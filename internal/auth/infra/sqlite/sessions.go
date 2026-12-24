package sqlite

import (
	"context"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/storage"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite/builder"
)

type (
	SessionsStore interface {
		domain.SessionsReader
		domain.SessionsWriter
	}

	sessionsStore struct {
		db *sqlite.Database
	}
)

func NewSessionsStore(db *sqlite.Database) SessionsStore {
	return &sessionsStore{db}
}

func (s *sessionsStore) GetSessionByToken(ctx context.Context, token domain.SessionToken) (domain.Session, error) {
	idle, oldest := sessionLimits()

	return builder.
		Query[domain.Session](`
			SELECT
				id
				,user_id
				,token_hash
				,user_agent
				,created_at
				,last_seen_at
			FROM sessions
			WHERE token_hash = ? AND last_seen_at > ? AND created_at > ?`, token.Hash(), idle, oldest).
		One(s.db, ctx, sessionMapper)
}

func (s *sessionsStore) HasSession(ctx context.Context, id domain.SessionID) (bool, error) {
	idle, oldest := sessionLimits()

	return builder.
		Query[bool]("SELECT EXISTS(SELECT 1 FROM sessions WHERE id = ? AND last_seen_at > ? AND created_at > ?)", id, idle, oldest).
		Extract(s.db, ctx)
}

func (s *sessionsStore) AddSession(ctx context.Context, session domain.Session) error {
	return s.db.InTransaction(ctx, func(ctx context.Context) error {
		idle, oldest := sessionLimits()

		if err := builder.
			Command("DELETE FROM sessions WHERE last_seen_at <= ? OR created_at <= ?", idle, oldest).
			Exec(s.db, ctx); err != nil {
			return err
		}

		return builder.
			Insert("sessions", builder.Values{
				"id":           session.ID,
				"user_id":      session.UserID,
				"token_hash":   session.TokenHash,
				"user_agent":   session.UserAgent,
				"created_at":   session.CreatedAt,
				"last_seen_at": session.LastSeenAt,
			}).
			Exec(s.db, ctx)
	})
}

func (s *sessionsStore) MarkSessionSeen(ctx context.Context, id domain.SessionID, at time.Time) error {
	return builder.
		Update("sessions", builder.Values{"last_seen_at": at}).
		F("WHERE id = ?", id).
		Exec(s.db, ctx)
}

func (s *sessionsStore) RenewSession(ctx context.Context, id domain.SessionID, hash domain.SessionTokenHash) error {
	return builder.
		Update("sessions", builder.Values{"token_hash": hash}).
		F("WHERE id = ?", id).
		Exec(s.db, ctx)
}

func (s *sessionsStore) EndSession(ctx context.Context, user domain.UserID, id domain.SessionID) error {
	result, err := s.db.ExecContext(ctx, "DELETE FROM sessions WHERE id = ? AND user_id = ?", id, user)

	if err != nil {
		return err
	}

	if ended, err := result.RowsAffected(); err != nil || ended > 0 {
		return err
	}

	return apperr.ErrNotFound
}

func (s *sessionsStore) EndSessions(ctx context.Context, user domain.UserID, except ...domain.SessionID) error {
	return builder.
		Command("DELETE FROM sessions WHERE user_id = ?", user).
		S(builder.Array("AND id NOT IN", except)).
		Exec(s.db, ctx)
}

// A session last used, or created, before these dates has expired.
func sessionLimits() (idle, oldest time.Time) {
	now := time.Now().UTC()

	return now.Add(-domain.SessionIdleTime), now.Add(-domain.SessionLifetime)
}

func sessionMapper(row storage.Scanner) (s domain.Session, err error) {
	err = row.Scan(
		&s.ID,
		&s.UserID,
		&s.TokenHash,
		&s.UserAgent,
		&s.CreatedAt,
		&s.LastSeenAt,
	)

	return s, err
}
