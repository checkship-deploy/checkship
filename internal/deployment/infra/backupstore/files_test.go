package backupstore_test

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
	"sync"
	"testing"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/backupstore"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

type dataDir string

func (d dataDir) DataDir() string { return string(d) }

type memoryRemote struct {
	mu      sync.Mutex
	objects map[string][]byte
	putErr  error
}

func (m *memoryRemote) Put(_ context.Context, key string, r io.Reader, size int64) error {
	if m.putErr != nil {
		return m.putErr
	}
	b, err := io.ReadAll(r)
	if err != nil {
		return err
	}
	if int64(len(b)) != size {
		return errors.New("size mismatch")
	}
	m.mu.Lock()
	m.objects[key] = b
	m.mu.Unlock()
	return nil
}

func (m *memoryRemote) Get(_ context.Context, key string) (io.ReadCloser, int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	b, ok := m.objects[key]
	if !ok {
		return nil, 0, errors.New("NoSuchKey")
	}
	return io.NopCloser(bytes.NewReader(b)), int64(len(b)), nil
}

func (m *memoryRemote) Remove(_ context.Context, key string) error {
	m.mu.Lock()
	delete(m.objects, key)
	m.mu.Unlock()
	return nil
}

// Storages by ID, one of them in use.
type remotes struct {
	current domain.StorageID
	all     map[domain.StorageID]*memoryRemote
}

func (r remotes) Current(context.Context) (backupstore.Current, error) {
	if r.current == "" {
		return backupstore.Current{}, nil
	}
	return backupstore.Current{ID: r.current, Remote: r.all[r.current]}, nil
}

func (r remotes) Get(_ context.Context, id domain.StorageID) (backupstore.Remote, error) {
	if remote, ok := r.all[id]; ok {
		return remote, nil
	}
	return nil, domain.ErrStorageUnreachable
}

func resultOf(content string) domain.BackupResult {
	sum := sha256.Sum256([]byte(content))
	return domain.BackupResult{Size: int64(len(content)), SHA256: hex.EncodeToString(sum[:])}
}

func Test_Files(t *testing.T) {
	ctx := context.Background()
	newBackup := func() domain.Backup {
		b, _ := domain.NewBackup(fixture.App(), domain.Production, domain.BackupTriggerManual, nil, true, "uid")
		return b
	}
	write := func(t *testing.T, files domain.BackupFiles, b domain.Backup, content string) {
		f, err := files.Create(ctx)
		assert.Nil(t, err)
		_, err = f.Write([]byte(content))
		assert.Nil(t, err)
		assert.Nil(t, f.Commit(b))
		assert.Nil(t, f.Abort()) // no-op after commit
	}
	read := func(t *testing.T, files domain.BackupFiles, b domain.Backup) string {
		rc, size, err := files.Open(ctx, b)
		assert.Nil(t, err)
		defer rc.Close()
		data, _ := io.ReadAll(rc)
		assert.Equal(t, int64(len(data)), size)
		return string(data)
	}

	t.Run("should keep archives in the data folder, readable by checkship only", func(t *testing.T) {
		dir := t.TempDir()
		files := backupstore.New(dataDir(dir), nil)
		b := newBackup()

		write(t, files, b, "archive")
		b.Succeeded(domain.BackupResult{}, domain.BackupCopies{Local: true})

		path := filepath.Join(dir, "backups", string(b.App()), string(b.ID())+".tar.gz")
		info, err := os.Stat(path)
		assert.Nil(t, err)
		assert.Equal(t, os.FileMode(0o600), info.Mode().Perm())
		assert.Equal(t, "archive", read(t, files, b))

		result, err := files.Store(ctx, b)
		assert.Nil(t, err)
		assert.False(t, result.Stored)
		assert.True(t, result.KeepLocal)

		assert.Nil(t, files.Delete(ctx, b))
		_, err = os.Stat(path)
		assert.True(t, os.IsNotExist(err))
	})

	t.Run("should leave nothing behind when an archive is aborted", func(t *testing.T) {
		dir := t.TempDir()
		files := backupstore.New(dataDir(dir), nil)

		f, err := files.Create(ctx)
		assert.Nil(t, err)
		_, _ = f.Write([]byte("half"))
		assert.Nil(t, f.Abort())

		entries, _ := os.ReadDir(filepath.Join(dir, "backups", ".partial"))
		assert.HasLength(t, 0, entries)
	})

	t.Run("should copy to the storage and read from it once the local copy is gone", func(t *testing.T) {
		remote := &memoryRemote{objects: map[string][]byte{}}
		files := backupstore.New(dataDir(t.TempDir()), remotes{current: "one", all: map[domain.StorageID]*memoryRemote{"one": remote}})
		b := newBackup()
		write(t, files, b, "archive")

		result, err := files.Store(ctx, b)
		assert.Nil(t, err)
		assert.True(t, result.Stored)
		assert.False(t, result.KeepLocal)
		assert.Equal(t, "archive", string(remote.objects[backupstore.Key(b)]))

		assert.Nil(t, files.RemoveLocal(ctx, b))
		b.Succeeded(resultOf("archive"), domain.BackupCopies{Stored: true, Storage: "one"})
		assert.Equal(t, "archive", read(t, files, b))

		assert.Nil(t, files.Delete(ctx, b))
		assert.HasLength(t, 0, keys(remote))
	})

	t.Run("should report the storage as unreachable and keep the local copy", func(t *testing.T) {
		remote := &memoryRemote{objects: map[string][]byte{}, putErr: errors.New("connection refused")}
		files := backupstore.New(dataDir(t.TempDir()), remotes{current: "one", all: map[domain.StorageID]*memoryRemote{"one": remote}})
		b := newBackup()
		write(t, files, b, "archive")

		result, err := files.Store(ctx, b)

		assert.ErrorIs(t, domain.ErrStorageUnreachable, err)
		assert.True(t, result.KeepLocal)
		assert.False(t, result.Stored)
	})

	t.Run("should open, move and delete a backup in the storage that has it, not the one in use", func(t *testing.T) {
		one, two := &memoryRemote{objects: map[string][]byte{}}, &memoryRemote{objects: map[string][]byte{}}
		dir := t.TempDir()
		files := backupstore.New(dataDir(dir), remotes{current: "two", all: map[domain.StorageID]*memoryRemote{"one": one, "two": two}})
		b := newBackup()
		b.Succeeded(resultOf("archive"), domain.BackupCopies{Stored: true, Storage: "one"})
		one.objects[backupstore.Key(b)] = []byte("archive")

		assert.Equal(t, "archive", read(t, files, b))

		result, err := files.Store(ctx, b)
		assert.Nil(t, err)
		assert.Equal(t, domain.StorageID("two"), result.Storage)
		assert.Equal(t, "archive", string(two.objects[backupstore.Key(b)]))
		assert.HasLength(t, 1, keys(one)) // The caller removes it once it is recorded

		assert.Nil(t, files.Delete(ctx, b))
		assert.HasLength(t, 0, keys(one))
		partial, _ := os.ReadDir(filepath.Join(dir, "backups", ".partial"))
		assert.HasLength(t, 0, partial)
	})

	t.Run("should not say a backup is deleted when its storage is unknown", func(t *testing.T) {
		files := backupstore.New(dataDir(t.TempDir()), remotes{all: map[domain.StorageID]*memoryRemote{}})
		b := newBackup()
		b.Succeeded(resultOf("archive"), domain.BackupCopies{Stored: true, Storage: "gone"})

		assert.ErrorIs(t, domain.ErrStorageUnreachable, files.Delete(ctx, b))
	})

	t.Run("should refuse to move or bring back an archive that changed", func(t *testing.T) {
		one, two := &memoryRemote{objects: map[string][]byte{}}, &memoryRemote{objects: map[string][]byte{}}
		files := backupstore.New(dataDir(t.TempDir()), remotes{current: "two", all: map[domain.StorageID]*memoryRemote{"one": one, "two": two}})
		b := newBackup()
		b.Succeeded(resultOf("archive"), domain.BackupCopies{Stored: true, Storage: "one"})
		one.objects[backupstore.Key(b)] = []byte("Archive")

		_, err := files.Store(ctx, b)
		assert.ErrorIs(t, domain.ErrBackupChecksum, err)
		assert.HasLength(t, 0, keys(two))
		assert.ErrorIs(t, domain.ErrBackupChecksum, files.BringBack(ctx, b))
	})

	t.Run("should bring an archive back to the data folder", func(t *testing.T) {
		one := &memoryRemote{objects: map[string][]byte{}}
		dir := t.TempDir()
		files := backupstore.New(dataDir(dir), remotes{all: map[domain.StorageID]*memoryRemote{"one": one}})
		b := newBackup()
		b.Succeeded(resultOf("archive"), domain.BackupCopies{Stored: true, Storage: "one"})
		one.objects[backupstore.Key(b)] = []byte("archive")

		assert.Nil(t, files.BringBack(ctx, b))
		assert.Nil(t, b.HasCopies(domain.BackupCopies{Local: true}))
		assert.Equal(t, "archive", read(t, files, b))
	})

	// The archive was read once to check it, then opened again to restore it: a change in between
	// went through.
	t.Run("should restore the very bytes that were checked", func(t *testing.T) {
		one := &memoryRemote{objects: map[string][]byte{}}
		dir := t.TempDir()
		files := backupstore.New(dataDir(dir), remotes{all: map[domain.StorageID]*memoryRemote{"one": one}})

		stored := newBackup()
		stored.Succeeded(resultOf("archive"), domain.BackupCopies{Stored: true, Storage: "one"})
		one.objects[backupstore.Key(stored)] = []byte("archive")
		opened, err := files.OpenVerified(ctx, stored)
		assert.Nil(t, err)
		one.objects[backupstore.Key(stored)] = []byte("changed")
		data, _ := io.ReadAll(opened)
		assert.Equal(t, "archive", string(data))
		assert.Nil(t, opened.Close())
		partial, _ := os.ReadDir(filepath.Join(dir, "backups", ".partial"))
		assert.HasLength(t, 0, partial)

		local := newBackup()
		write(t, files, local, "archive")
		local.Succeeded(resultOf("archive"), domain.BackupCopies{Local: true})
		opened, err = files.OpenVerified(ctx, local)
		assert.Nil(t, err)
		path := filepath.Join(dir, "backups", filepath.FromSlash(backupstore.Key(local)))
		assert.Nil(t, os.WriteFile(path+".new", []byte("changed"), 0o600))
		assert.Nil(t, os.Rename(path+".new", path))
		data, _ = io.ReadAll(opened)
		assert.Equal(t, "archive", string(data))
		assert.Nil(t, opened.Close())

		_, err = files.OpenVerified(ctx, local)
		assert.ErrorIs(t, domain.ErrBackupChecksum, err)
	})

	t.Run("should remove the archives an earlier run did not finish", func(t *testing.T) {
		dir := t.TempDir()
		files := backupstore.New(dataDir(dir), nil)
		f, err := files.Create(ctx)
		assert.Nil(t, err)
		_, _ = f.Write([]byte("half"))

		assert.Nil(t, files.CleanPartials())

		_, err = os.Stat(filepath.Join(dir, "backups", ".partial"))
		assert.True(t, os.IsNotExist(err))
	})
}

func keys(m *memoryRemote) []string {
	out := []string{}
	for k := range m.objects {
		out = append(out, k)
	}
	return out
}
