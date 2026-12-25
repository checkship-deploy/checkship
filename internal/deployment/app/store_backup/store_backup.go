package store_backup

import (
	"context"
	"errors"

	"github.com/checkship-deploy/checkship/internal/deployment/app/move_backups"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/log"
)

type (
	// Ask for a backup that is not in the storage to be copied there again.
	Request struct {
		bus.Command[bus.UnitType]

		ID string `json:"-"`
	}

	// Copies the archive of a backup to the storage.
	Command struct {
		bus.Command[bus.UnitType]

		ID string `json:"id"`
	}
)

func (Request) Name_() string        { return "deployment.command.request_backup_store" }
func (Command) Name_() string        { return "deployment.command.store_backup" }
func (c Command) ResourceID() string { return c.ID }

func RequestHandler(reader domain.BackupsReader, scheduler bus.Scheduler) bus.RequestHandler[bus.UnitType, Request] {
	return func(ctx context.Context, req Request) (bus.UnitType, error) {
		backup, err := reader.GetByID(ctx, domain.BackupID(req.ID))

		if err != nil {
			return bus.Unit, err
		}

		if backup.Status() != domain.BackupStatusSucceeded {
			return bus.Unit, domain.ErrBackupNotFinished
		}

		return bus.Unit, scheduler.Queue(ctx, Command{ID: req.ID}, bus.WithPolicy(bus.JobPolicyMerge|bus.JobPolicyCancellable))
	}
}

// An uploaded archive is only here at first: it goes to the storage like any other. The others were
// already sent, or say why they couldn't be.
func OnBackupSucceededHandler(storage domain.BackupStorageReader, scheduler bus.Scheduler) bus.SignalHandler[domain.BackupSucceeded] {
	return func(ctx context.Context, evt domain.BackupSucceeded) error {
		if evt.Stored || evt.StoreError.HasValue() {
			return nil
		}

		settings, err := storage.Get(ctx)

		if err != nil {
			return err
		}

		if settings.Mode() == domain.BackupStorageLocal {
			return nil
		}

		return scheduler.Queue(ctx, Command{ID: string(evt.ID)}, bus.WithPolicy(bus.JobPolicyMerge|bus.JobPolicyCancellable))
	}
}

func Handler(reader domain.BackupsReader, mover *move_backups.Mover, logger log.Logger) bus.RequestHandler[bus.UnitType, Command] {
	return func(ctx context.Context, cmd Command) (bus.UnitType, error) {
		backup, err := reader.GetByID(ctx, domain.BackupID(cmd.ID))

		if err != nil {
			if errors.Is(err, apperr.ErrNotFound) {
				return bus.Unit, nil
			}

			return bus.Unit, err
		}

		if backup.Status() != domain.BackupStatusSucceeded {
			return bus.Unit, nil
		}

		// The backup says why, and can be sent again from the dashboard
		if err = mover.Move(ctx, backup); err != nil {
			logger.Warnw("backup not copied to the storage", "backup", backup.ID(), "error", err)
		}

		return bus.Unit, nil
	}
}
