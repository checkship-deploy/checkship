package reset_password_test

import (
	"context"
	"testing"

	"github.com/checkship-deploy/checkship/internal/auth/app/reset_password"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/auth/infra/crypto"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

func Test_ResetPassword(t *testing.T) {
	hasher := crypto.NewBCryptHasher()

	arrange := func(tb testing.TB, seed ...fixture.SeedBuilder) (
		bus.RequestHandler[string, reset_password.Command],
		*fixture.Context,
	) {
		ctx := fixture.PrepareDatabase(tb, seed...)
		return reset_password.Handler(ctx.UsersStore, ctx.UsersStore, ctx.SessionsStore, hasher, ctx.Database), ctx
	}

	t.Run("should require an account", func(t *testing.T) {
		handler, _ := arrange(t)
		_, err := handler(context.Background(), reset_password.Command{Password: "four quiet river stones"})

		assert.ErrorIs(t, apperr.ErrNotFound, err)
	})

	t.Run("should follow the rules of a new password", func(t *testing.T) {
		user := fixture.User(fixture.WithEmail("john.the.admin@doe.com"))
		handler, _ := arrange(t, fixture.WithUsers(&user))

		for password, expected := range map[string]error{
			"short":                  domain.ErrPasswordTooShort,
			"john.the.admin@doe.com": domain.ErrPasswordNotAllowed,
		} {
			_, err := handler(context.Background(), reset_password.Command{Password: password})
			assert.ValidationError(t, validate.FieldErrors{"password": expected}, err)
		}
	})

	t.Run("should change the password and sign every device out", func(t *testing.T) {
		user := fixture.User(fixture.WithEmail("john@doe.com"))
		handler, ctx := arrange(t, fixture.WithUsers(&user))
		session, token := domain.NewSession(user.ID(), "")
		assert.Nil(t, ctx.SessionsStore.AddSession(context.Background(), session))

		email, err := handler(context.Background(), reset_password.Command{Password: "four quiet river stones"})

		assert.Nil(t, err)
		assert.Equal(t, "john@doe.com", email)
		_, err = ctx.SessionsStore.GetSessionByToken(context.Background(), token)
		assert.ErrorIs(t, apperr.ErrNotFound, err)
		saved, err := ctx.UsersStore.GetByID(context.Background(), user.ID())
		assert.Nil(t, err)
		assert.Nil(t, hasher.Compare("four quiet river stones", saved.Password()))
	})
}
