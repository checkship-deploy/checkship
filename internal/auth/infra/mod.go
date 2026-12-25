package infra

import (
	"time"

	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"

	"github.com/checkship-deploy/checkship/internal/auth/app/create_first_account"
	"github.com/checkship-deploy/checkship/internal/auth/app/end_other_sessions"
	"github.com/checkship-deploy/checkship/internal/auth/app/end_session"
	"github.com/checkship-deploy/checkship/internal/auth/app/login"
	"github.com/checkship-deploy/checkship/internal/auth/app/refresh_api_key"
	"github.com/checkship-deploy/checkship/internal/auth/app/reset_password"
	"github.com/checkship-deploy/checkship/internal/auth/app/update_user"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/internal/auth/infra/attempts"
	"github.com/checkship-deploy/checkship/internal/auth/infra/crypto"
	authsqlite "github.com/checkship-deploy/checkship/internal/auth/infra/sqlite"
)

// Setup the auth module
func Setup(
	logger log.Logger,
	db *sqlite.Database,
	b bus.Bus,
) (domain.UsersReader, authsqlite.SessionsStore, error) {
	usersStore := authsqlite.NewUsersStore(db)
	sessionsStore := authsqlite.NewSessionsStore(db)
	authQueryHandler := authsqlite.NewGateway(db)

	passwordHasher := crypto.NewBCryptHasher()
	keyGenerator := crypto.NewKeyGenerator()
	passwordAttempts := attempts.New(time.Now)

	bus.Register(b, login.Handler(usersStore, sessionsStore, passwordHasher, passwordAttempts))
	bus.Register(b, create_first_account.Handler(usersStore, usersStore, passwordHasher, keyGenerator))
	bus.Register(b, update_user.Handler(usersStore, usersStore, sessionsStore, passwordHasher, passwordAttempts, db))
	bus.Register(b, reset_password.Handler(usersStore, usersStore, sessionsStore, passwordHasher, db))
	bus.Register(b, refresh_api_key.Handler(usersStore, usersStore, keyGenerator))
	bus.Register(b, end_session.Handler(sessionsStore))
	bus.Register(b, end_other_sessions.Handler(sessionsStore))
	bus.Register(b, authQueryHandler.GetProfile)
	bus.Register(b, authQueryHandler.ListSessions)

	return usersStore, sessionsStore, db.Migrate(authsqlite.Migrations)
}
