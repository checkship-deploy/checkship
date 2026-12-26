// Package backupstorage tells whether the storage of the backups works, and has it set up again.
// install.sh uses it: it has no session to ask the API with.
package backupstorage

import (
	"context"
	"errors"
	"fmt"
	"io"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/app/configure_storage"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/backupstore"
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/bus/memory"
	bussqlite "github.com/checkship-deploy/checkship/pkg/bus/sqlite"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/spf13/cobra"
)

const checkTimeout = 10 * time.Second // The installer asks again when it takes longer

type Options interface {
	ConnectionString() string
	BackupHelperImage() string
}

// Only what the command needs: migrations and setups are left to the server, which runs meanwhile.
func Root(options Options, logger log.Logger) *cobra.Command {
	return command(options, logger, backupstore.NewChecker())
}

func command(options Options, logger log.Logger, checker domain.BackupStorageChecker) *cobra.Command {
	var again bool

	cmd := &cobra.Command{
		Use:   "backup-storage",
		Short: "Check the storage of the backups, or set the built-in one up again",
		Long: `Check the storage of the backups, or set the built-in one up again.

Prints its mode (local, builtin or external), its state (none, configuring, failed, unreachable or
ready), its error, and the image that copies the files of a backup, one per line. It is only ready
when a small file could be written, read and deleted just now. A setup is made by the running server
a few seconds later.`,
		Args: cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			b := memory.NewBus()
			db, err := sqlite.Open(options.ConnectionString(), logger, b)

			if err != nil {
				return err
			}

			defer db.Close()

			settings, err := deploymentsqlite.NewBackupStorageStore(db).Get(cmd.Context())

			if err != nil {
				return err
			}

			if again {
				if settings.Mode() != domain.BackupStorageBuiltin {
					return errors.New("checkship does not run this storage")
				}

				scheduler := bus.NewScheduler(bussqlite.NewScheduledJobsStore(db), logger, b)

				if err = configure_storage.Queue(cmd.Context(), scheduler, settings.Version()); err != nil {
					return err
				}
			}

			return show(cmd.Context(), settings, checker, options.BackupHelperImage(), cmd.OutOrStdout())
		},
	}

	cmd.Flags().BoolVar(&again, "again", false, "set the built-in storage up again")

	return cmd
}

func show(ctx context.Context, settings domain.BackupStorage, checker domain.BackupStorageChecker, helperImage string, out io.Writer) error {
	state, code := string(settings.Status()), settings.ErrorCode().Get("")

	if !settings.Saved() {
		state = "none" // Its setup could not even be prepared
	} else if access, err := settings.Remote(); err == nil && access.HasValue() {
		// What was saved says it worked once. An update or a removed container may have changed that.
		ctx, cancel := context.WithTimeout(ctx, checkTimeout)
		defer cancel()

		if err = checker.Check(ctx, access.MustGet()); err != nil {
			state, code = "unreachable", domain.ErrorCode(err)
		}
	}

	_, err := fmt.Fprintf(out, "mode=%s\nstate=%s\nerror=%s\nhelper_image=%s\n", settings.Mode(), state, code, helperImage)

	return err
}
