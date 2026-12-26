package move_backups

import (
	"context"
	"errors"

	"github.com/checkship-deploy/checkship/internal/deployment/app/configure_storage"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/log"
)

type (
	// Ask for the backups to be brought where the settings want them, now.
	Request struct {
		bus.Command[bus.UnitType]
	}

	// Checks the storage in use, then brings every archive where the settings want it: to that storage
	// from the ones used before it, or back to the data folder when there is none any more. Also sends
	// again what could not be sent before. It retries for as long as the storage doesn't answer, and
	// has the built-in one set up again, in case its container was stopped or removed.
	Command struct {
		bus.Command[bus.UnitType]
	}

	// Moves one archive at a time. A copy is only removed once the other one is there and recorded.
	Mover struct {
		storage domain.BackupStorageReader
		writer  domain.BackupsWriter
		reader  domain.BackupsReader
		files   domain.BackupFiles
		logger  log.Logger
	}
)

func (Request) Name_() string        { return "deployment.command.request_backups_move" }
func (Command) Name_() string        { return "deployment.command.move_backups" }
func (c Command) ResourceID() string { return "backup_storage" }

func NewMover(
	storage domain.BackupStorageReader,
	reader domain.BackupsReader,
	writer domain.BackupsWriter,
	files domain.BackupFiles,
	logger log.Logger,
) *Mover {
	return &Mover{storage, writer, reader, files, logger}
}

func Queue(ctx context.Context, scheduler bus.Scheduler) error {
	return scheduler.Queue(ctx, Command{}, bus.WithGroup("deployment.backup_storage"), bus.WithPolicy(bus.JobPolicyMerge))
}

func RequestHandler(scheduler bus.Scheduler) bus.RequestHandler[bus.UnitType, Request] {
	return func(ctx context.Context, _ Request) (bus.UnitType, error) {
		return bus.Unit, Queue(ctx, scheduler)
	}
}

func Handler(
	reader domain.BackupStorageReader,
	writer domain.BackupStorageWriter,
	backups domain.BackupsReader,
	targets domain.TargetsReader,
	provider domain.Provider,
	checker domain.BackupStorageChecker,
	mover *Mover,
	scheduler bus.Scheduler,
	logger log.Logger,
) bus.RequestHandler[bus.UnitType, Command] {
	return func(ctx context.Context, _ Command) (bus.UnitType, error) {
		settings, err := reader.Get(ctx)

		if err != nil {
			return bus.Unit, err
		}

		access, err := settings.Remote()

		if errors.Is(err, domain.ErrStorageNotReady) {
			return bus.Unit, nil // Queued again once it is
		}

		if err != nil {
			return bus.Unit, err
		}

		current := settings.ID()

		if a, isRemote := access.TryGet(); isRemote {
			checkErr := checker.Check(ctx, a)

			if err = writer.SetProblem(ctx, current, checkErr); err != nil {
				return bus.Unit, err
			}

			if checkErr != nil {
				if settings.Mode() == domain.BackupStorageBuiltin {
					return bus.Unit, errors.Join(checkErr, configure_storage.Queue(ctx, scheduler, settings.Version()))
				}

				return bus.Unit, checkErr
			}
		}

		misplaced, err := backups.GetMisplaced(ctx, current)

		if err != nil {
			return bus.Unit, err
		}

		problems := make(map[domain.StorageID]error)

		for _, backup := range misplaced {
			from := backup.Storage()

			// One archive that can't be moved must not hold the others back. The backup says why.
			if err = mover.Move(ctx, backup); err != nil {
				logger.Warnw("backup not moved", "backup", backup.ID(), "from", from, "to", current, "error", err)

				if backup.Stored() {
					problems[from] = err
				}
			}
		}

		return bus.Unit, clear(ctx, reader, writer, targets, provider, problems, logger)
	}
}

// Stops the built-in storages used before that have nothing left, and forgets how to reach the others.
func clear(
	ctx context.Context,
	reader domain.BackupStorageReader,
	writer domain.BackupStorageWriter,
	targets domain.TargetsReader,
	provider domain.Provider,
	problems map[domain.StorageID]error,
	logger log.Logger,
) error {
	former, err := reader.GetFormer(ctx)

	if err != nil {
		return err
	}

	for _, storage := range former {
		if storage.Copies > 0 {
			if err = writer.SetProblem(ctx, storage.ID, problems[storage.ID]); err != nil {
				return err
			}

			continue
		}

		if storage.Mode == domain.BackupStorageBuiltin {
			target, err := targets.GetByID(ctx, storage.Target.Get(""))

			if err != nil && !errors.Is(err, apperr.ErrNotFound) {
				return err
			}

			if err == nil {
				if err = provider.RemoveStorage(ctx, target); err != nil {
					logger.Warnw("could not remove a built-in storage that is no longer used", "target", target.ID(), "error", err)
					continue // Tried again next time
				}
			}
		}

		if err = writer.Forget(ctx, storage.ID); err != nil {
			return err
		}
	}

	return nil
}

// Copies the archive of a backup where the settings want it. When it can't, the error is recorded on the
// backup, whose copies stay as they were.
func (m *Mover) Move(ctx context.Context, backup domain.Backup) error {
	before := backup.Copies()
	after := before

	store, err := m.files.Store(ctx, backup)

	switch {
	case err != nil:
		after.Err = err
	case store.Stored:
		after.Stored = true
		after.Storage = store.Storage
	case before.Stored: // No storage any more
		if !before.Local {
			err = m.files.BringBack(ctx, backup)
		}

		if err != nil {
			after.Err = err
		} else {
			after = domain.BackupCopies{Local: true}
		}
	default:
		return nil // Kept here, and nowhere else to go
	}

	if err != nil {
		return errors.Join(err, m.record(ctx, backup.ID(), after))
	}

	if err = m.record(ctx, backup.ID(), after); err != nil {
		return err
	}

	// Recorded: what is left of the previous copies can go
	if before.Stored && before.Storage != "" && before.Storage != after.Storage {
		if err = m.files.RemoveStored(ctx, backup, before.Storage); err != nil {
			m.logger.Warnw("an archive that was moved is still in the previous storage", "backup", backup.ID(), "storage", before.Storage, "error", err)
		}
	}

	if after.Stored && !before.Stored && before.Local && !store.KeepLocal {
		if err = m.files.RemoveLocal(ctx, backup); err != nil {
			m.logger.Warnw("could not remove the local copy of a stored backup", "backup", backup.ID(), "error", err)
			return nil
		}

		after.Local = false

		return m.record(ctx, backup.ID(), after)
	}

	return nil
}

func (m *Mover) record(ctx context.Context, id domain.BackupID, copies domain.BackupCopies) error {
	backup, err := m.reader.GetByID(ctx, id)

	if err != nil {
		if errors.Is(err, apperr.ErrNotFound) {
			return nil // Deleted meanwhile
		}

		return err
	}

	if err = backup.HasCopies(copies); err != nil {
		return err
	}

	return m.writer.Write(ctx, &backup)
}

// The storage changed, or works again.
func OnBackupStorageChangedHandler(scheduler bus.Scheduler) bus.SignalHandler[domain.BackupStorageChanged] {
	return func(ctx context.Context, evt domain.BackupStorageChanged) error {
		if evt.Status != domain.BackupStorageReady {
			return nil
		}

		return Queue(ctx, scheduler)
	}
}

// A new backup could not be sent: finds out why, and sends it once the storage answers.
func OnBackupSucceededHandler(scheduler bus.Scheduler) bus.SignalHandler[domain.BackupSucceeded] {
	return func(ctx context.Context, evt domain.BackupSucceeded) error {
		if !evt.StoreError.HasValue() {
			return nil
		}

		return Queue(ctx, scheduler)
	}
}
