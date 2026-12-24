package login_test

import (
	"context"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/app/login"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/auth/infra/attempts"
	"github.com/checkship-deploy/checkship/internal/auth/infra/crypto"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/validate"
	"github.com/checkship-deploy/checkship/pkg/validate/strings"
)

func Test_Login(t *testing.T) {
	hasher := crypto.NewBCryptHasher()

	arrange := func(tb testing.TB, seed ...fixture.SeedBuilder) (
		bus.RequestHandler[login.Result, login.Command],
		*fixture.Context,
	) {
		context := fixture.PrepareDatabase(tb, seed...)
		return login.Handler(context.UsersStore, context.SessionsStore, hasher, attempts.New(time.Now)), context
	}

	t.Run("should require valid inputs", func(t *testing.T) {
		handler, _ := arrange(t)
		_, err := handler(context.Background(), login.Command{})

		assert.ValidationError(t, validate.FieldErrors{
			"email":    domain.ErrInvalidEmail,
			"password": strings.ErrRequired,
		}, err)
	})

	t.Run("should complains if email does not exists", func(t *testing.T) {
		handler, _ := arrange(t)
		_, err := handler(context.Background(), login.Command{
			Email:    "notexisting@example.com",
			Password: "no_body_cares",
		})

		assert.ValidationError(t, validate.FieldErrors{
			"email":    domain.ErrInvalidEmailOrPassword,
			"password": domain.ErrInvalidEmailOrPassword,
		}, err)
	})

	t.Run("should complains if password does not match", func(t *testing.T) {
		existingUser := fixture.User(
			fixture.WithEmail("existing@example.com"),
			fixture.WithPassword("raw_password_hash", hasher),
		)
		handler, _ := arrange(t, fixture.WithUsers(&existingUser))

		_, err := handler(context.Background(), login.Command{
			Email:    "existing@example.com",
			Password: "no_body_cares",
		})

		assert.ValidationError(t, validate.FieldErrors{
			"email":    domain.ErrInvalidEmailOrPassword,
			"password": domain.ErrInvalidEmailOrPassword,
		}, err)
	})

	t.Run("should start a session if it succeeds", func(t *testing.T) {
		existingUser := fixture.User(
			fixture.WithEmail("existing@example.com"),
			fixture.WithPassword("password", hasher),
		)
		handler, ctx := arrange(t, fixture.WithUsers(&existingUser))

		result, err := handler(context.Background(), login.Command{
			Email:     "existing@example.com",
			Password:  "password",
			UserAgent: "Firefox",
		})

		assert.Nil(t, err)
		assert.Equal(t, string(existingUser.ID()), result.UserID)
		assert.HasLength(t, 0, ctx.Dispatcher.Signals())

		session, err := ctx.SessionsStore.GetSessionByToken(context.Background(), result.Token)
		assert.Nil(t, err)
		assert.Equal(t, existingUser.ID(), session.UserID)
		assert.Equal(t, "Firefox", session.UserAgent)
	})

	t.Run("should wait after five wrong passwords, known email or not", func(t *testing.T) {
		existingUser := fixture.User(
			fixture.WithEmail("existing@example.com"),
			fixture.WithPassword("password", hasher),
		)
		handler, _ := arrange(t, fixture.WithUsers(&existingUser))

		for _, email := range []string{"existing@example.com", "unknown@example.com"} {
			for range 5 {
				_, err := handler(context.Background(), login.Command{Email: email, Password: "wrong"})
				assert.ErrorIs(t, validate.ErrValidationFailed, err)
			}

			// Even the right one has to wait.
			_, err := handler(context.Background(), login.Command{Email: email, Password: "password"})
			_, isWaiting := apperr.As[domain.TooManyAttempts](err)
			assert.True(t, isWaiting)
		}
	})
}
