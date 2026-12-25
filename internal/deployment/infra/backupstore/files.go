// Package backupstore keeps backup archives in checkship's data folder and,
// when one is configured, in an S3-compatible storage.
package backupstore

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"syscall"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/id"
	"github.com/checkship-deploy/checkship/pkg/ostools"
)

const (
	backupsDir   = "backups"
	partialDir   = ".partial"
	archiveExt   = ".tar.gz"
	partialExt   = ".partial"
	filePerm     = 0o600 // Archives hold application data, only checkship reads them
	directoryDir = 0o700
)

type (
	Options interface {
		DataDir() string
	}

	// An S3-compatible place to copy archives to.
	Remote interface {
		Put(ctx context.Context, key string, r io.Reader, size int64) error
		Get(ctx context.Context, key string) (io.ReadCloser, int64, error)
		Remove(ctx context.Context, key string) error
	}

	// The storages archives are sent to and found in.
	Remotes interface {
		// The one in use, a zero value when there is none.
		Current(context.Context) (Current, error)
		// One that has copies, in use or not.
		Get(context.Context, domain.StorageID) (Remote, error)
	}

	Current struct {
		ID        domain.StorageID
		Remote    Remote
		KeepLocal bool // Keep the copy in the data folder once it is sent
	}

	files struct {
		root    string
		remotes Remotes
	}

	noRemotes struct{}

	localFile struct {
		f    *os.File
		root string
		done bool
	}
)

func (noRemotes) Current(context.Context) (Current, error) { return Current{}, nil }
func (noRemotes) Get(context.Context, domain.StorageID) (Remote, error) {
	return nil, domain.ErrStorageUnreachable
}

// Creates the backup files service. remotes may be nil when there is no storage.
func New(opts Options, remotes Remotes) domain.BackupFiles {
	if remotes == nil {
		remotes = noRemotes{}
	}

	return &files{
		root:    filepath.Join(opts.DataDir(), backupsDir),
		remotes: remotes,
	}
}

func (s *files) CleanPartials() error { return os.RemoveAll(filepath.Join(s.root, partialDir)) }

// Key of a backup archive, the same in the data folder and in the storage.
func Key(b domain.Backup) string {
	return string(b.App()) + "/" + string(b.ID()) + archiveExt
}

func (s *files) localPath(b domain.Backup) string {
	return filepath.Join(s.root, filepath.FromSlash(Key(b)))
}

func (s *files) Create(context.Context) (domain.BackupFile, error) { return s.create() }

func (s *files) create() (*localFile, error) {
	dir := filepath.Join(s.root, partialDir)

	if err := os.MkdirAll(dir, directoryDir); err != nil {
		return nil, err
	}

	f, err := os.OpenFile(filepath.Join(dir, id.New[string]()+partialExt), os.O_CREATE|os.O_EXCL|os.O_RDWR, filePerm)

	if err != nil {
		return nil, err
	}

	return &localFile{f: f, root: s.root}, nil
}

func (s *files) Store(ctx context.Context, b domain.Backup) (domain.BackupStoreResult, error) {
	kept := domain.BackupStoreResult{KeepLocal: true}
	current, err := s.remotes.Current(ctx)

	if err != nil || current.Remote == nil {
		return kept, err
	}

	archive, size, err := s.source(ctx, b)

	if err != nil {
		return kept, err
	}

	defer archive.Close()

	if err = current.Remote.Put(ctx, Key(b), archive, size); err != nil {
		return kept, storageError(err)
	}

	return domain.BackupStoreResult{Stored: true, Storage: current.ID, KeepLocal: current.KeepLocal}, nil
}

// The archive to send: the one in the data folder, or a checked copy of the stored one.
func (s *files) source(ctx context.Context, b domain.Backup) (io.ReadCloser, int64, error) {
	// A new backup is not known to be here yet, so the file itself says
	f, size, err := openFile(s.localPath(b))

	if err == nil {
		return f, size, nil
	}

	if !errors.Is(err, fs.ErrNotExist) || !b.Stored() {
		return nil, 0, err
	}

	archive, size, err := s.fetch(ctx, b)

	if err != nil {
		return nil, 0, err
	}

	return archive, size, nil
}

func (s *files) BringBack(ctx context.Context, b domain.Backup) error {
	archive, _, err := s.fetch(ctx, b)

	if err != nil {
		return err
	}

	defer archive.Close()

	return archive.Commit(b)
}

func (s *files) OpenVerified(ctx context.Context, b domain.Backup) (io.ReadSeekCloser, error) {
	if b.Local() {
		f, _, err := openFile(s.localPath(b))

		if err == nil {
			if err = verify(f, b); err != nil {
				f.Close()
				return nil, err
			}

			return f, nil
		}

		if !errors.Is(err, fs.ErrNotExist) || !b.Stored() {
			return nil, err
		}
	}

	archive, _, err := s.fetch(ctx, b)

	if err != nil {
		return nil, err
	}

	return archive, nil
}

// Copies a stored archive to a temporary file and checks it. Close removes the file.
func (s *files) fetch(ctx context.Context, b domain.Backup) (archive *fetched, size int64, err error) {
	remote, err := s.remotes.Get(ctx, b.Storage())

	if err != nil {
		return nil, 0, storageError(err)
	}

	content, _, err := remote.Get(ctx, Key(b))

	if err != nil {
		return nil, 0, storageError(err)
	}

	defer content.Close()

	file, err := s.create()

	if err != nil {
		return nil, 0, err
	}

	defer func() {
		if err != nil {
			_ = file.Abort()
		}
	}()

	if size, err = io.Copy(file, content); err != nil {
		if _, known := apperr.As[apperr.Error](err); known {
			return nil, 0, err // The data folder is full
		}

		return nil, 0, storageError(err)
	}

	if _, err = file.f.Seek(0, io.SeekStart); err != nil {
		return nil, 0, err
	}

	if err = verify(file.f, b); err != nil {
		return nil, 0, err
	}

	return &fetched{file}, size, nil
}

// Reads the whole archive, compares it with the checksum made with the backup, and goes back to its
// start.
func verify(f *os.File, b domain.Backup) error {
	result, isDone := b.Result().TryGet()

	if !isDone {
		return domain.ErrBackupNotFinished
	}

	h := sha256.New()

	if _, err := io.Copy(h, f); err != nil {
		return err
	}

	if hex.EncodeToString(h.Sum(nil)) != result.SHA256 {
		return domain.ErrBackupChecksum
	}

	_, err := f.Seek(0, io.SeekStart)

	return err
}

func openFile(path string) (*os.File, int64, error) {
	f, err := os.Open(path)

	if err != nil {
		return nil, 0, err
	}

	info, err := f.Stat()

	if err != nil {
		f.Close()
		return nil, 0, err
	}

	return f, info.Size(), nil
}

// Every error of a storage has a code people can act on. What the storage said stays in the logs.
func storageError(err error) error {
	if _, known := apperr.As[apperr.Error](err); known {
		return err
	}

	return apperr.Wrap(domain.ErrStorageUnreachable, err)
}

func (s *files) RemoveLocal(_ context.Context, b domain.Backup) error {
	err := os.Remove(s.localPath(b))

	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}

	return err
}

func (s *files) Open(ctx context.Context, b domain.Backup) (io.ReadCloser, int64, error) {
	if b.Local() {
		f, size, err := openFile(s.localPath(b))

		if err == nil {
			return f, size, nil
		}

		if !errors.Is(err, fs.ErrNotExist) || !b.Stored() {
			return nil, 0, err
		}
	}

	if !b.Stored() {
		return nil, 0, apperr.ErrNotFound
	}

	remote, err := s.remotes.Get(ctx, b.Storage())

	if err != nil {
		return nil, 0, storageError(err)
	}

	rc, size, err := remote.Get(ctx, Key(b))

	if err != nil {
		return nil, 0, storageError(err)
	}

	return rc, size, nil
}

// The storage first: if it doesn't answer, the backup is still there as it was.
func (s *files) Delete(ctx context.Context, b domain.Backup) error {
	if b.Stored() {
		if err := s.RemoveStored(ctx, b, b.Storage()); err != nil {
			return err
		}
	}

	return s.RemoveLocal(ctx, b)
}

func (s *files) RemoveStored(ctx context.Context, b domain.Backup, storage domain.StorageID) error {
	remote, err := s.remotes.Get(ctx, storage)

	if err != nil {
		return storageError(err)
	}

	if err = remote.Remove(ctx, Key(b)); err != nil {
		return storageError(err)
	}

	return nil
}

// An archive fetched from a storage, in a temporary file unless it is committed.
type fetched struct{ *localFile }

func (f *fetched) Read(p []byte) (int, error)              { return f.f.Read(p) }
func (f *fetched) ReadAt(p []byte, off int64) (int, error) { return f.f.ReadAt(p, off) }
func (f *fetched) Seek(off int64, from int) (int64, error) { return f.f.Seek(off, from) }
func (f *fetched) Close() error                            { return f.Abort() }

func (f *localFile) Write(p []byte) (int, error) {
	n, err := f.f.Write(p)

	return n, diskError(err)
}

func diskError(err error) error {
	if errors.Is(err, syscall.ENOSPC) || errors.Is(err, syscall.EDQUOT) {
		return apperr.Wrap(domain.ErrServerDiskFull, err)
	}

	return err
}

func (f *localFile) Commit(b domain.Backup) error {
	if err := f.f.Sync(); err != nil {
		return diskError(err)
	}

	if err := f.f.Close(); err != nil {
		return diskError(err)
	}

	target := filepath.Join(f.root, filepath.FromSlash(Key(b)))

	if err := ostools.MkdirAll(filepath.Dir(target)); err != nil {
		return err
	}

	if err := os.Rename(f.f.Name(), target); err != nil {
		return err
	}

	f.done = true

	return nil
}

func (f *localFile) Abort() error {
	if f.done {
		return nil
	}

	f.done = true
	_ = f.f.Close()

	err := os.Remove(f.f.Name())

	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}

	return err
}
