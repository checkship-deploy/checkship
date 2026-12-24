package domain_test

import (
	"strings"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

func Test_NewSession(t *testing.T) {
	t.Run("should only know the hash of its token", func(t *testing.T) {
		session, token := domain.NewSession("uid", "Firefox")

		assert.Equal(t, 43, len(token)) // 32 random bytes
		assert.Equal(t, token.Hash(), session.TokenHash)
		assert.NotEqual(t, string(token), string(session.TokenHash))
		assert.Equal(t, domain.UserID("uid"), session.UserID)
		assert.Equal(t, "Firefox", session.UserAgent)
		assert.Equal(t, session.CreatedAt, session.LastSeenAt)
	})

	t.Run("should never give the same token twice", func(t *testing.T) {
		_, first := domain.NewSession("uid", "")
		_, second := domain.NewSession("uid", "")

		assert.NotEqual(t, first, second)
	})

	t.Run("should cut a very long user agent", func(t *testing.T) {
		session, _ := domain.NewSession("uid", strings.Repeat("a", 10_000))

		assert.Equal(t, 400, len(session.UserAgent))
	})

	t.Run("should be seen again every five minutes", func(t *testing.T) {
		session, _ := domain.NewSession("uid", "")

		assert.False(t, session.IsSeenAgain(session.LastSeenAt.Add(4*time.Minute)))
		assert.True(t, session.IsSeenAgain(session.LastSeenAt.Add(5*time.Minute)))
	})
}
