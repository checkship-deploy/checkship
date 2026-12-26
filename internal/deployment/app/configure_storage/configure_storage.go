package configure_storage

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/log"
)

const checkAttempts = 10 // The gateway needs a moment after its container starts

type (
	// Runs the built-in backup storage on its target and finds how to reach it. The archives of the
	// storage used before are then moved by another job. It retries until the storage works.
	Command struct {
		bus.Command[bus.UnitType]

		Version time.Time `json:"version"`
	}

	// Checks that the built-in storage still answers, and has it set up again when it doesn't: its
	// container may have been stopped or removed. Without it, only the next backup would find out.
	CheckCommand struct {
		bus.Command[bus.UnitType]
	}

	Options interface {
		BuiltinStorageImage() string
	}
)

func (Command) Name_() string        { return "deployment.command.configure_storage" }
func (c Command) ResourceID() string { return "backup_storage" }
func (CheckCommand) Name_() string   { return "deployment.command.check_backup_storage" }

// Queue the setup of the built-in storage, for the settings of the given version.
func Queue(ctx context.Context, scheduler bus.Scheduler, version time.Time) error {
	return scheduler.Queue(ctx, Command{Version: version}, bus.WithGroup("deployment.backup_storage"), bus.WithPolicy(bus.JobPolicyMerge))
}

func Handler(
	reader domain.BackupStorageReader,
	writer domain.BackupStorageWriter,
	targets domain.TargetsReader,
	provider domain.Provider,
	checker domain.BackupStorageChecker,
	options Options,
	logger log.Logger,
) bus.RequestHandler[bus.UnitType, Command] {
	return func(ctx context.Context, cmd Command) (bus.UnitType, error) {
		settings, err := reader.Get(ctx)

		if err != nil {
			return bus.Unit, err
		}

		if settings.Mode() != domain.BackupStorageBuiltin || !settings.Version().Equal(cmd.Version) {
			return bus.Unit, nil // Changed since, a newer job takes over
		}

		endpoint, useSSL, setupErr := setup(ctx, settings, targets, provider, checker, options, logger)

		if setupErr != nil {
			logger.Errorw("built-in backup storage not ready", "error", setupErr)
		}

		// Read again: the settings may have changed while the storage started
		if settings, err = reader.Get(ctx); err != nil {
			return bus.Unit, err
		}

		if settings.Mode() != domain.BackupStorageBuiltin || !settings.Version().Equal(cmd.Version) {
			return bus.Unit, nil
		}

		settings.BuiltinConfigured(cmd.Version, endpoint, useSSL, setupErr)

		if err = writer.Write(ctx, &settings); err != nil {
			return bus.Unit, err
		}

		// A slow Docker or a registry that doesn't answer must not leave backups without a storage
		// until the next restart: the job runs again, and the settings say why meanwhile.
		return bus.Unit, setupErr
	}
}

func CheckHandler(
	reader domain.BackupStorageReader,
	writer domain.BackupStorageWriter,
	checker domain.BackupStorageChecker,
	scheduler bus.Scheduler,
	logger log.Logger,
) bus.RequestHandler[bus.UnitType, CheckCommand] {
	return func(ctx context.Context, _ CheckCommand) (bus.UnitType, error) {
		settings, err := reader.Get(ctx)

		// Its setup already runs, or is tried again
		if err != nil || settings.Mode() != domain.BackupStorageBuiltin || settings.Status() != domain.BackupStorageReady {
			return bus.Unit, err
		}

		checkErr := checker.Check(ctx, settings.Access())

		if checkErr == nil || ctx.Err() != nil {
			return bus.Unit, nil
		}

		logger.Warnw("built-in backup storage stopped answering, setting it up again", "error", checkErr)

		return bus.Unit, errors.Join(
			writer.SetProblem(ctx, settings.ID(), checkErr), // Cleared once the backups were moved there
			Queue(ctx, scheduler, settings.Version()),
		)
	}
}

func setup(
	ctx context.Context,
	settings domain.BackupStorage,
	targets domain.TargetsReader,
	provider domain.Provider,
	checker domain.BackupStorageChecker,
	options Options,
	logger log.Logger,
) (string, bool, error) {
	target, err := targets.GetByID(ctx, settings.Target().MustGet())

	if err != nil {
		return "", false, err
	}

	access := settings.Access()
	endpoints, err := provider.SetupStorage(ctx, target, domain.BuiltinStorageSpec{
		Image:     options.BuiltinStorageImage(),
		AccessKey: access.AccessKey,
		SecretKey: string(access.SecretKey),
	})

	if err != nil {
		return "", false, err
	}

	var errs []error

	for attempt := 0; attempt < checkAttempts; attempt++ {
		for _, e := range endpoints {
			candidate := access
			candidate.Endpoint = e.Address
			candidate.UseSSL = e.UseSSL

			checkErr := checker.Check(ctx, candidate)

			if checkErr == nil {
				logger.Infow("built-in backup storage ready", "endpoint", e.Address, "target", target.ID())
				return e.Address, e.UseSSL, nil
			}

			errs = append(errs, fmt.Errorf("%s: %w", e.Address, checkErr))
		}

		select {
		case <-ctx.Done():
			return "", false, ctx.Err()
		case <-time.After(2 * time.Second):
		}
	}

	return "", false, apperr.Wrap(domain.ErrStorageUnreachable, errors.Join(errs[max(0, len(errs)-len(endpoints)):]...))
}

// Queue the setup of the built-in storage each time its settings change.
func OnBackupStorageChangedHandler(scheduler bus.Scheduler) bus.SignalHandler[domain.BackupStorageChanged] {
	return func(ctx context.Context, evt domain.BackupStorageChanged) error {
		if evt.Mode != domain.BackupStorageBuiltin || evt.Status != domain.BackupStorageConfiguring {
			return nil
		}

		return Queue(ctx, scheduler, evt.Version)
	}
}
