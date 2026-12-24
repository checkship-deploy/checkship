package login

import (
	"context"
	"errors"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/validate"
	"github.com/checkship-deploy/checkship/pkg/validate/strings"
)

type (
	// Log the user in, which starts a session.
	Command struct {
		bus.Command[Result]

		Email     string `json:"email"`
		Password  string `json:"password"`
		UserAgent string `json:"-"`
	}

	Result struct {
		UserID string
		Token  domain.SessionToken
	}
)

func (Command) Name_() string { return "auth.command.login" }

func Handler(
	reader domain.UsersReader,
	sessions domain.SessionsWriter,
	hasher domain.PasswordHasher,
	attempts domain.Attempts,
) bus.RequestHandler[Result, Command] {
	// Compared when the email is unknown, so the answer takes as long as for a known one.
	noPassword, _ := hasher.Hash("no account has this password")

	return func(ctx context.Context, cmd Command) (Result, error) {
		var email domain.Email

		if err := validate.Struct(validate.Of{
			"email":    validate.Value(cmd.Email, &email, domain.EmailFrom),
			"password": validate.Field(cmd.Password, strings.Required),
		}); err != nil {
			return Result{}, err
		}

		key := "email:" + string(email)

		if err := attempts.Take(key); err != nil {
			return Result{}, err
		}

		user, err := reader.GetByEmail(ctx, email)
		isUnknown := errors.Is(err, apperr.ErrNotFound)

		if err != nil && !isUnknown {
			return Result{}, err
		}

		password := user.Password()

		if isUnknown {
			password = noPassword
		}

		if err = hasher.Compare(cmd.Password, password); err != nil || isUnknown {
			return Result{}, validate.Wrap(domain.ErrInvalidEmailOrPassword, "email", "password")
		}

		attempts.Clear(key)

		session, token := domain.NewSession(user.ID(), cmd.UserAgent)

		if err = sessions.AddSession(ctx, session); err != nil {
			return Result{}, err
		}

		return Result{UserID: string(user.ID()), Token: token}, nil
	}
}
