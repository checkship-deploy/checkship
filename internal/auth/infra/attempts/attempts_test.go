package attempts

import (
	"strconv"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

func Test_Attempts(t *testing.T) {
	arrange := func() (domain.Attempts, *time.Time) {
		now := time.Date(2026, 12, 24, 0, 0, 0, 0, time.UTC)
		return New(func() time.Time { return now }), &now
	}

	take := func(t *testing.T, a domain.Attempts, key string, times int) {
		for range times {
			assert.Nil(t, a.Take(key))
		}
	}

	waits := func(t *testing.T, a domain.Attempts, key string, expected time.Duration) {
		err, isWaiting := apperr.As[domain.TooManyAttempts](a.Take(key))
		assert.True(t, isWaiting)
		assert.Equal(t, expected, err.Wait)
	}

	t.Run("should make the sixth try wait a minute", func(t *testing.T) {
		a, now := arrange()
		take(t, a, "john", 5)
		waits(t, a, "john", time.Minute)

		*now = now.Add(20 * time.Second)
		waits(t, a, "john", 40*time.Second) // Trying while waiting doesn't make it longer
	})

	t.Run("should allow one try after each wait", func(t *testing.T) {
		a, now := arrange()
		take(t, a, "john", 5)

		for range 3 {
			*now = now.Add(time.Minute)
			take(t, a, "john", 1)
			waits(t, a, "john", time.Minute)
		}
	})

	t.Run("should count each key alone", func(t *testing.T) {
		a, _ := arrange()
		take(t, a, "john", 5)
		take(t, a, "jane", 5)
	})

	t.Run("should start again after a right password, or some time", func(t *testing.T) {
		a, now := arrange()
		take(t, a, "john", 5)
		a.Clear("john")
		take(t, a, "john", 5)

		*now = now.Add(forgetAfter + time.Second)
		take(t, a, "john", 5)
	})

	t.Run("should not grow without end", func(t *testing.T) {
		a, _ := arrange()

		for i := range maxKeys + 50 {
			take(t, a, strconv.Itoa(i), 1)
		}

		assert.True(t, len(a.(*limiter).keys) <= maxKeys)
	})
}
