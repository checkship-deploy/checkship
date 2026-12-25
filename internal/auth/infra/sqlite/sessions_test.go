package sqlite_test

import (
	"context"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

func Test_SessionsStore(t *testing.T) {
	ctx := context.Background()

	t.Run("should find a session by its token, until it expires", func(t *testing.T) {
		user := fixture.User()
		store := fixture.PrepareDatabase(t, fixture.WithUsers(&user)).SessionsStore
		now := time.Now().UTC()

		tests := []struct {
			name              string
			created, lastSeen time.Duration
			isFound           bool
		}{
			{"new", 0, 0, true},
			{"almost idle", 20 * 24 * time.Hour, domain.SessionIdleTime - time.Hour, true},
			{"idle", 20 * 24 * time.Hour, domain.SessionIdleTime + time.Hour, false},
			{"used but too old", domain.SessionLifetime + time.Hour, time.Minute, false},
		}

		for _, test := range tests {
			session, token := domain.NewSession(user.ID(), "")
			assert.Nil(t, store.AddSession(ctx, session))
			session.CreatedAt, session.LastSeenAt = now.Add(-test.created), now.Add(-test.lastSeen)
			// Written as is, to not depend on the clock.
			assert.Nil(t, store.MarkSessionSeen(ctx, session.ID, session.LastSeenAt))

			if test.created > domain.SessionLifetime {
				assert.Nil(t, store.EndSession(ctx, user.ID(), session.ID))
				session.LastSeenAt = now
				assert.Nil(t, store.AddSession(ctx, session))
			}

			found, err := store.GetSessionByToken(ctx, token)
			exists, existsErr := store.HasSession(ctx, session.ID)

			assert.Nil(t, existsErr)
			assert.Equal(t, test.isFound, exists, test.name)

			if test.isFound {
				assert.Nil(t, err)
				assert.Equal(t, session.ID, found.ID)
			} else {
				assert.ErrorIs(t, apperr.ErrNotFound, err)
			}
		}
	})

	t.Run("should refuse the previous token of a renewed session", func(t *testing.T) {
		user := fixture.User()
		store := fixture.PrepareDatabase(t, fixture.WithUsers(&user)).SessionsStore
		session, token := domain.NewSession(user.ID(), "")
		assert.Nil(t, store.AddSession(ctx, session))

		renewed := domain.NewSessionToken()
		assert.Nil(t, store.RenewSession(ctx, session.ID, renewed.Hash()))

		_, err := store.GetSessionByToken(ctx, token)
		assert.ErrorIs(t, apperr.ErrNotFound, err)
		_, err = store.GetSessionByToken(ctx, renewed)
		assert.Nil(t, err)
	})

	t.Run("should only end the sessions of the given user", func(t *testing.T) {
		john, jane := fixture.User(), fixture.User()
		store := fixture.PrepareDatabase(t, fixture.WithUsers(&john, &jane)).SessionsStore
		first, _ := domain.NewSession(john.ID(), "")
		second, _ := domain.NewSession(john.ID(), "")
		other, _ := domain.NewSession(jane.ID(), "")

		for _, session := range []domain.Session{first, second, other} {
			assert.Nil(t, store.AddSession(ctx, session))
		}

		assert.ErrorIs(t, apperr.ErrNotFound, store.EndSession(ctx, john.ID(), other.ID))
		assert.Nil(t, store.EndSessions(ctx, john.ID(), first.ID))

		for id, expected := range map[domain.SessionID]bool{first.ID: true, second.ID: false, other.ID: true} {
			exists, err := store.HasSession(ctx, id)
			assert.Nil(t, err)
			assert.Equal(t, expected, exists)
		}

		assert.Nil(t, store.EndSessions(ctx, john.ID()))
		exists, _ := store.HasSession(ctx, first.ID)
		assert.False(t, exists)
	})
}
