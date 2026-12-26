// Package localtarget tells the state of the target of this machine, and sets its address.
// install.sh uses it: it has no session to ask the API with.
package localtarget

import (
	"context"
	"errors"
	"fmt"
	"io"
	"strings"

	"github.com/checkship-deploy/checkship/internal/deployment/app/configure_target"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	_ "github.com/checkship-deploy/checkship/internal/deployment/infra/provider/docker" // How its targets are read
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/bus/memory"
	bussqlite "github.com/checkship-deploy/checkship/pkg/bus/sqlite"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/spf13/cobra"
)

type Options interface {
	ConnectionString() string
}

// Only what the command needs: migrations and setups are left to the server, which runs meanwhile.
func Root(options Options, logger log.Logger) *cobra.Command {
	var (
		address string
		again   bool
	)

	cmd := &cobra.Command{
		Use:   "local-target",
		Short: "Show the target of this machine, change its address or set it up again",
		Long: `Show the target of this machine, change its address or set it up again.

Prints its name, address, state (none, configuring, ready, failed or deleting) and error, one per
line. A change is made by the running server a few seconds later.`,
		Args: cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			b := memory.NewBus()
			db, err := sqlite.Open(options.ConnectionString(), logger, b)

			if err != nil {
				return err
			}

			defer db.Close()

			// The jobs queued here are run by the server, which looks for them every few seconds
			scheduler := bus.NewScheduler(bussqlite.NewScheduledJobsStore(db), logger, b)
			bus.On(b, configure_target.OnTargetStateChangedHandler(scheduler))

			store := deploymentsqlite.NewTargetsStore(db)

			if address != "" || again {
				if err = change(cmd.Context(), store, address, again); err != nil {
					return err
				}
			}

			return show(cmd.Context(), store, cmd.OutOrStdout())
		},
	}

	cmd.Flags().StringVar(&address, "address", "", "address to give to the target, such as https://example.com")
	cmd.Flags().BoolVar(&again, "again", false, "set the target up again")

	return cmd
}

func change(ctx context.Context, store deploymentsqlite.TargetsStore, address string, again bool) error {
	target, err := store.GetLocalTarget(ctx)

	if errors.Is(err, apperr.ErrNotFound) {
		return errors.New("there is no target for this machine")
	}

	if err != nil {
		return err
	}

	if address != "" {
		url, err := domain.TargetUrlFrom(address)

		if err != nil {
			return fmt.Errorf("%s is not an address, expected something like https://example.com", address)
		}

		requirement, err := store.CheckUrlAvailability(ctx, url, target.ID())

		if err != nil {
			return err
		}

		if err = target.ExposeServicesAutomatically(requirement); err != nil {
			return err
		}
	}

	// A setup that is already on its way is as good as another one
	if again {
		if err = target.Reconfigure(); err != nil && !errors.Is(err, domain.ErrTargetConfigurationInProgress) {
			return err
		}
	}

	return store.Write(ctx, &target)
}

func show(ctx context.Context, store deploymentsqlite.TargetsStore, out io.Writer) error {
	target, err := store.GetLocalTarget(ctx)

	if errors.Is(err, apperr.ErrNotFound) {
		_, err = fmt.Fprintln(out, "state=none")
		return err
	}

	if err != nil {
		return err
	}

	var address string

	if url, isSet := target.Url().TryGet(); isSet {
		address = url.String()
	}

	state := "ready"

	switch target.CheckAvailability() {
	case nil:
	case domain.ErrTargetConfigurationInProgress:
		state = "configuring"
	case domain.ErrTargetCleanupRequested:
		state = "deleting"
	default:
		state = "failed"
	}

	_, err = fmt.Fprintf(out, "name=%s\naddress=%s\nstate=%s\nerror=%s\n",
		target.Name(), address, state, strings.Join(strings.Fields(target.ErrCode().Get("")), " "))

	return err
}
