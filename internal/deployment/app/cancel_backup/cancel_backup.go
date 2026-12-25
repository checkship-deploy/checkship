package cancel_backup

import (
	"context"
	"errors"

	"github.com/checkship-deploy/checkship/internal/deployment/app/backup_volumes"
	"github.com/checkship-deploy/checkship/internal/deployment/app/restore_volumes"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
)

type (
	// Give up on a backup that still waits for its turn.
	Command struct {
		bus.Command[bus.UnitType]

		ID string `json:"-"`
	}

	// Give up on a restore that still waits for its turn.
	RestoreCommand struct {
		bus.Command[bus.UnitType]

		BackupID string `json:"-"`
		ID       string `json:"-"`
	}
)

func (Command) Name_() string        { return "deployment.command.cancel_backup" }
func (RestoreCommand) Name_() string { return "deployment.command.cancel_restore" }

func Handler(reader domain.BackupsReader, writer domain.BackupsWriter, jobs bus.JobsCanceller) bus.RequestHandler[bus.UnitType, Command] {
	return func(ctx context.Context, cmd Command) (bus.UnitType, error) {
		backup, err := reader.GetByID(ctx, domain.BackupID(cmd.ID))

		if err != nil {
			return bus.Unit, err
		}

		// Its job goes first: once it is gone nothing can start this backup, and the signal it sends
		// tells the backup.
		if err = jobs.Cancel(ctx, backup_volumes.Command{}.Name_(), cmd.ID); !errors.Is(err, apperr.ErrNotFound) {
			return bus.Unit, started(err)
		}

		if err = backup.Cancel(); err != nil {
			return bus.Unit, err
		}

		return bus.Unit, writer.Write(ctx, &backup)
	}
}

func RestoreHandler(reader domain.RestoresReader, writer domain.RestoresWriter, jobs bus.JobsCanceller) bus.RequestHandler[bus.UnitType, RestoreCommand] {
	return func(ctx context.Context, cmd RestoreCommand) (bus.UnitType, error) {
		restore, err := reader.GetByID(ctx, domain.RestoreID(cmd.ID))

		if err != nil {
			return bus.Unit, err
		}

		if restore.Backup() != domain.BackupID(cmd.BackupID) {
			return bus.Unit, apperr.ErrNotFound
		}

		if err = jobs.Cancel(ctx, restore_volumes.Command{}.Name_(), cmd.ID); !errors.Is(err, apperr.ErrNotFound) {
			return bus.Unit, started(err)
		}

		if err = restore.Cancel(); err != nil {
			return bus.Unit, err
		}

		return bus.Unit, writer.Write(ctx, &restore)
	}
}

func started(err error) error {
	if errors.Is(err, bus.ErrJobStarted) {
		return domain.ErrBackupStarted
	}

	return err
}

// A cancelled job, from here or from the jobs page, leaves a backup or a restore that will never start.
func OnJobCancelledHandler(
	backups domain.BackupsReader,
	backupsWriter domain.BackupsWriter,
	restores domain.RestoresReader,
	restoresWriter domain.RestoresWriter,
) bus.SignalHandler[bus.JobCancelled] {
	return func(ctx context.Context, evt bus.JobCancelled) error {
		var err error

		switch evt.MessageName {
		case backup_volumes.Command{}.Name_():
			var backup domain.Backup

			if backup, err = backups.GetByID(ctx, domain.BackupID(evt.ResourceID)); err == nil {
				if err = backup.Cancel(); err == nil {
					err = backupsWriter.Write(ctx, &backup)
				}
			}
		case restore_volumes.Command{}.Name_():
			var restore domain.Restore

			if restore, err = restores.GetByID(ctx, domain.RestoreID(evt.ResourceID)); err == nil {
				if err = restore.Cancel(); err == nil {
					err = restoresWriter.Write(ctx, &restore)
				}
			}
		}

		if errors.Is(err, apperr.ErrNotFound) {
			return nil
		}

		return err
	}
}
