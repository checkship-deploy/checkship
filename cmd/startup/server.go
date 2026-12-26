package startup

import (
	"context"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/app/create_first_account"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	authinfra "github.com/checkship-deploy/checkship/internal/auth/infra"
	authsqlite "github.com/checkship-deploy/checkship/internal/auth/infra/sqlite"
	"github.com/checkship-deploy/checkship/internal/deployment/app/configure_storage"
	"github.com/checkship-deploy/checkship/internal/deployment/app/expose_checkship_container"
	"github.com/checkship-deploy/checkship/internal/deployment/app/update_backup_storage"
	deploymentdomain "github.com/checkship-deploy/checkship/internal/deployment/domain"
	deploymentinfra "github.com/checkship-deploy/checkship/internal/deployment/infra"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/bus/memory"
	bussqlite "github.com/checkship-deploy/checkship/pkg/bus/sqlite"
	"github.com/checkship-deploy/checkship/pkg/live"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/monad"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

const storageCheckInterval = time.Minute

type (
	// Represents a services root containing every services used by a server.
	ServerRoot interface {
		Cleanup() error
		Bus() bus.Dispatcher
		Logger() log.Logger
		UsersReader() domain.UsersReader
		SessionsStore() authsqlite.SessionsStore
		ScheduledJobsStore() bus.ScheduledJobsStore
		Live() *live.Hub
		LogSignals() *live.Signals
	}

	ServerOptions interface {
		deploymentinfra.Options

		AppExposedUrl() monad.Maybe[deploymentdomain.Url]
		DefaultEmail() string
		DefaultPassword() string
		RunnersDefinitions([]string, log.Logger) ([]bus.RunnerDefinition, error)
		ConnectionString() string
	}

	serverRoot struct {
		bus            bus.Bus
		logger         log.Logger
		db             *sqlite.Database
		usersReader    domain.UsersReader
		sessionsStore  authsqlite.SessionsStore
		schedulerStore bus.ScheduledJobsStore
		scheduler      bus.RunnableScheduler
		live           *live.Hub
		logSignals     *live.Signals
		stopChecks     context.CancelFunc
		checksStopped  chan struct{}
	}
)

// Instantiate a new server root, registering and initializing every services
// needed by the server.
func Server(options ServerOptions, logger log.Logger) (ServerRoot, error) {
	s := &serverRoot{
		logger: logger,
	}

	s.bus = memory.NewBus()

	db, err := sqlite.Open(options.ConnectionString(), s.logger, s.bus)

	if err != nil {
		return nil, err
	}

	s.db = db

	s.schedulerStore = bussqlite.NewScheduledJobsStore(s.db)

	if err = s.schedulerStore.Setup(); err != nil {
		return nil, err
	}

	// Runners are started at the end, once every job handler is registered
	s.scheduler = bus.NewScheduler(s.schedulerStore, s.logger, s.bus)

	// Setup auth infrastructure
	if s.usersReader, s.sessionsStore, err = authinfra.Setup(s.logger, s.db, s.bus); err != nil {
		return nil, err
	}

	// Wakes the live deployment log streams up each time a log is written
	s.logSignals = live.NewSignals()

	// Setups deployment infrastructure
	if err = deploymentinfra.Setup(
		options,
		s.logger,
		s.db,
		s.bus,
		s.scheduler,
		s.schedulerStore,
		s.logSignals,
	); err != nil {
		return nil, err
	}

	// Live hints for the dashboard (server-sent events): 5 streams per user, 100 in all, 32 buffered
	// hints per stream. Registered before anything runs, the bus handlers map isn't synchronized.
	s.live = live.NewHub(5, 100, 32)
	deploymentinfra.RegisterLiveHints(s.bus, s.live.Publish)

	// Create the first account if needed
	uid, err := bus.Send(s.bus, context.Background(), create_first_account.Command{
		Email:    options.DefaultEmail(),
		Password: options.DefaultPassword(),
	})

	if err != nil {
		return nil, err
	}

	// Create the target needed to expose checkship itself and manage certificates if needed
	if exposedUrl, isSet := options.AppExposedUrl().TryGet(); isSet {
		container := exposedUrl.User().Get("")

		s.logger.Infow("exposing checkship container using the local target, creating it if needed, the container may restart once done",
			"container", container)

		if _, err := bus.Send(s.bus, domain.WithUserID(context.Background(), domain.UserID(uid)), expose_checkship_container.Command{
			Container: container,
			Url:       exposedUrl.WithoutUser().String(),
		}); err != nil {
			if _, isInvalid := apperr.As[validate.FieldErrors](err); isInvalid {
				return nil, err
			}

			// Not a reason to stop: checkship is where the user sees what is wrong with the target
			// and sets it up again, which also attaches the container.
			s.logger.Errorw("could not expose checkship through the proxy of its local target, check that this target has an address and is ready", "error", err)
		}
	}

	// Install built-in backup storage on the local target, creating the target if needed.
	// A saved storage gets its Docker network access back, which an upgrade removes.
	if _, err := bus.Send(s.bus, domain.WithUserID(context.Background(), domain.UserID(uid)), update_backup_storage.EnsureCommand{}); err != nil {
		s.logger.Warnw("could not prepare the backup storage, new backups stay in the data folder until it answers", "error", err)
	}

	// Every job type is known once the handlers are registered (bus.Register fills
	// bus.Marshallable), so the runners configuration can be checked against them.
	runners, err := options.RunnersDefinitions(bus.Marshallable.Keys(), s.logger)

	if err != nil {
		return nil, err
	}

	s.scheduler.Start(runners...)
	s.checkStorage()

	return s, nil
}

// Looks at the built-in backup storage now and then, so it is ready before a backup needs it.
func (s *serverRoot) checkStorage() {
	ctx, cancel := context.WithCancel(context.Background())
	s.stopChecks, s.checksStopped = cancel, make(chan struct{})

	go func() {
		defer close(s.checksStopped)

		ticker := time.NewTicker(storageCheckInterval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if _, err := bus.Send(s.bus, ctx, configure_storage.CheckCommand{}); err != nil && ctx.Err() == nil {
					s.logger.Errorw("could not check the backup storage", "error", err)
				}
			}
		}
	}()
}

func (s *serverRoot) Cleanup() error {
	s.logger.Debug("cleaning server services")

	s.stopChecks()
	<-s.checksStopped
	s.scheduler.Stop()

	return s.db.Close()
}

func (s *serverRoot) Bus() bus.Dispatcher                        { return s.bus }
func (s *serverRoot) Logger() log.Logger                         { return s.logger }
func (s *serverRoot) UsersReader() domain.UsersReader            { return s.usersReader }
func (s *serverRoot) SessionsStore() authsqlite.SessionsStore    { return s.sessionsStore }
func (s *serverRoot) ScheduledJobsStore() bus.ScheduledJobsStore { return s.schedulerStore }
func (s *serverRoot) Live() *live.Hub                            { return s.live }
func (s *serverRoot) LogSignals() *live.Signals                  { return s.logSignals }
