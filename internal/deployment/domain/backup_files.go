package domain

import (
	"context"
	"io"
)

type (
	// Where backup archives are kept: checkship's data folder, plus the storage
	// configured for backups when there is one.
	BackupFiles interface {
		// Starts a new archive in the data folder. Nothing is visible until Commit.
		Create(context.Context) (BackupFile, error)
		// Removes the archives an earlier run did not finish. Call it before anything writes one.
		CleanPartials() error
		// Copies the archive of a backup to the storage in use, from the data folder or from the storage
		// that has it. Stored is false with a nil error when no storage is configured.
		Store(context.Context, Backup) (BackupStoreResult, error)
		// Copies an archive that is only in a storage back to the data folder.
		BringBack(context.Context, Backup) error
		// Removes the copy in the data folder.
		RemoveLocal(context.Context, Backup) error
		// Opens a copy for reading: the local one first, the storage otherwise.
		Open(context.Context, Backup) (io.ReadCloser, int64, error)
		// Same as Open, for the archive of a restore: all of it is checked against the checksum of the
		// backup first, and what is then read is that very copy.
		OpenVerified(context.Context, Backup) (io.ReadSeekCloser, error)
		// Removes every copy of a backup.
		Delete(context.Context, Backup) error
		// Removes the copy a storage has.
		RemoveStored(context.Context, Backup, StorageID) error
	}

	BackupFile interface {
		io.Writer
		// Moves the archive to its place for the given backup.
		Commit(Backup) error
		// Throws the archive away. Safe to call after Commit.
		Abort() error
	}

	BackupStoreResult struct {
		Stored    bool      // A copy is now in the storage
		Storage   StorageID // Which one
		KeepLocal bool      // The storage settings ask to keep the copy in the data folder
	}
)
