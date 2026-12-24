package sqlite

import (
	"context"

	"github.com/checkship-deploy/checkship/internal/auth/app/get_profile"
	"github.com/checkship-deploy/checkship/internal/auth/app/list_sessions"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/storage"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite/builder"
)

type gateway struct {
	db *sqlite.Database
}

func NewGateway(db *sqlite.Database) *gateway {
	return &gateway{db}
}

func (s *gateway) GetProfile(ctx context.Context, q get_profile.Query) (get_profile.Profile, error) {
	return builder.
		Query[get_profile.Profile](`
			SELECT
				id
				,email
				,registered_at
				,api_key
			FROM users
			WHERE id = ?`, q.ID).
		One(s.db, ctx, profileMapper)
}

func (s *gateway) ListSessions(ctx context.Context, q list_sessions.Query) ([]list_sessions.Session, error) {
	idle, oldest := sessionLimits()

	return builder.
		Query[list_sessions.Session](`
			SELECT
				id
				,id = ?
				,user_agent
				,created_at
				,last_seen_at
			FROM sessions
			WHERE user_id = ? AND last_seen_at > ? AND created_at > ?
			ORDER BY last_seen_at DESC, id`, q.Current, q.UserID, idle, oldest).
		All(s.db, ctx, sessionListMapper)
}

func sessionListMapper(row storage.Scanner) (s list_sessions.Session, err error) {
	var userAgent string

	err = row.Scan(
		&s.ID,
		&s.IsCurrent,
		&userAgent,
		&s.CreatedAt,
		&s.LastSeenAt,
	)

	s.Browser, s.System, s.IsMobile = list_sessions.ParseUserAgent(userAgent)
	s.ExpiresAt = s.LastSeenAt.Add(domain.SessionIdleTime)

	if end := s.CreatedAt.Add(domain.SessionLifetime); end.Before(s.ExpiresAt) {
		s.ExpiresAt = end
	}

	return s, err
}

func profileMapper(row storage.Scanner) (p get_profile.Profile, err error) {
	err = row.Scan(
		&p.ID,
		&p.Email,
		&p.RegisteredAt,
		&p.APIKey,
	)

	return p, err
}
