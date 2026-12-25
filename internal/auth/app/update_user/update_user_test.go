package update_user_test

import (
	"context"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/app/update_user"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/auth/infra/attempts"
	"github.com/checkship-deploy/checkship/internal/auth/infra/crypto"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/monad"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

func Test_UpdateUser(t *testing.T) {
	const (
		current = "admin" // Short: the ones chosen before keep working
		next    = "four quiet river stones"
	)

	hasher := crypto.NewBCryptHasher()

	arrange := func(tb testing.TB, seed ...fixture.SeedBuilder) (
		bus.RequestHandler[update_user.Result, update_user.Command],
		*fixture.Context,
	) {
		ctx := fixture.PrepareDatabase(tb, seed...)
		return update_user.Handler(ctx.UsersStore, ctx.UsersStore, ctx.SessionsStore, hasher, attempts.New(time.Now), ctx.Database), ctx
	}

	john := func() domain.User {
		return fixture.User(fixture.WithEmail("john@doe.com"), fixture.WithPassword(current, hasher))
	}

	t.Run("should require an existing user", func(t *testing.T) {
		handler, _ := arrange(t)
		_, err := handler(context.Background(), update_user.Command{CurrentPassword: current})

		assert.ErrorIs(t, apperr.ErrNotFound, err)
	})

	t.Run("should require valid inputs", func(t *testing.T) {
		handler, _ := arrange(t)

		_, err := handler(context.Background(), update_user.Command{
			Email:    monad.Value("notanemail"),
			Password: monad.Value("short"),
		})

		assert.ValidationError(t, validate.FieldErrors{
			"email":            domain.ErrInvalidEmail,
			"password":         domain.ErrPasswordTooShort,
			"current_password": domain.ErrInvalidCurrentPassword,
		}, err)
	})

	t.Run("should change nothing without the right current password", func(t *testing.T) {
		user := john()
		handler, ctx := arrange(t, fixture.WithUsers(&user))

		_, err := handler(context.Background(), update_user.Command{
			ID:              string(user.ID()),
			CurrentPassword: "wrong",
			Email:           monad.Value("another@email.com"),
			Password:        monad.Value(next),
		})

		assert.ValidationError(t, validate.FieldErrors{
			"current_password": domain.ErrInvalidCurrentPassword,
		}, err)
		assert.HasLength(t, 0, ctx.Dispatcher.Signals())
	})

	t.Run("should wait after five wrong passwords, on that session only", func(t *testing.T) {
		user := john()
		handler, _ := arrange(t, fixture.WithUsers(&user))
		command := update_user.Command{ID: string(user.ID()), SessionID: "one", CurrentPassword: "wrong", Email: monad.Value("another@email.com")}

		for range 5 {
			_, err := handler(context.Background(), command)
			assert.ErrorIs(t, validate.ErrValidationFailed, err)
		}

		command.CurrentPassword = current
		_, err := handler(context.Background(), command)
		_, isWaiting := apperr.As[domain.TooManyAttempts](err)
		assert.True(t, isWaiting)

		command.SessionID = "two"
		_, err = handler(context.Background(), command)
		assert.Nil(t, err)
	})

	t.Run("should fail if the email is taken by another user", func(t *testing.T) {
		user := john()
		jane := fixture.User(fixture.WithEmail("jane@doe.com"))
		handler, _ := arrange(t, fixture.WithUsers(&user, &jane))

		_, err := handler(context.Background(), update_user.Command{
			ID:              string(user.ID()),
			CurrentPassword: current,
			Email:           monad.Value("jane@doe.com"),
		})

		assert.ValidationError(t, validate.FieldErrors{
			"email": domain.ErrEmailAlreadyTaken,
		}, err)
	})

	t.Run("should refuse the current password or the email as the new password", func(t *testing.T) {
		user := fixture.User(fixture.WithEmail("john.the.admin@doe.com"), fixture.WithPassword(next, hasher))
		handler, _ := arrange(t, fixture.WithUsers(&user))

		for _, password := range []string{next, "John.The.Admin@doe.com"} {
			_, err := handler(context.Background(), update_user.Command{
				ID:              string(user.ID()),
				CurrentPassword: next,
				Password:        monad.Value(password),
			})

			assert.ValidationError(t, validate.FieldErrors{
				"password": domain.ErrPasswordNotAllowed,
			}, err)
		}
	})

	t.Run("should keep every session when only the email changes", func(t *testing.T) {
		user := john()
		handler, ctx := arrange(t, fixture.WithUsers(&user))
		session, token := domain.NewSession(user.ID(), "")
		assert.Nil(t, ctx.SessionsStore.AddSession(context.Background(), session))

		result, err := handler(context.Background(), update_user.Command{
			ID:              string(user.ID()),
			CurrentPassword: current,
			Email:           monad.Value("another@email.com"),
		})

		assert.Nil(t, err)
		assert.False(t, result.Token.HasValue())
		_, err = ctx.SessionsStore.GetSessionByToken(context.Background(), token)
		assert.Nil(t, err)

		assert.HasLength(t, 1, ctx.Dispatcher.Signals())
		changed := assert.Is[domain.UserEmailChanged](t, ctx.Dispatcher.Signals()[0])
		assert.Equal(t, domain.UserEmailChanged{ID: user.ID(), Email: "another@email.com"}, changed)
	})

	t.Run("should sign the other devices out and renew this one after a new password", func(t *testing.T) {
		user := john()
		handler, ctx := arrange(t, fixture.WithUsers(&user))
		this, thisToken := domain.NewSession(user.ID(), "")
		other, otherToken := domain.NewSession(user.ID(), "")

		for _, session := range []domain.Session{this, other} {
			assert.Nil(t, ctx.SessionsStore.AddSession(context.Background(), session))
		}

		result, err := handler(context.Background(), update_user.Command{
			ID:              string(user.ID()),
			SessionID:       string(this.ID),
			CurrentPassword: current,
			Password:        monad.Value(next),
		})

		assert.Nil(t, err)

		for _, token := range []domain.SessionToken{thisToken, otherToken} {
			_, err = ctx.SessionsStore.GetSessionByToken(context.Background(), token)
			assert.ErrorIs(t, apperr.ErrNotFound, err)
		}

		renewed, err := ctx.SessionsStore.GetSessionByToken(context.Background(), result.Token.MustGet())
		assert.Nil(t, err)
		assert.Equal(t, this.ID, renewed.ID)

		saved, err := ctx.UsersStore.GetByID(context.Background(), user.ID())
		assert.Nil(t, err)
		assert.Nil(t, hasher.Compare(next, saved.Password()))
	})
}
