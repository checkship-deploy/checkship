package update_user

import (
	"context"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/monad"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

type (
	// Update what a user signs in with. Always asks for the current password: an open session is
	// not enough. A new password signs every other device out.
	Command struct {
		bus.Command[Result]

		ID              string              `json:"-"`
		SessionID       string              `json:"-"`
		CurrentPassword string              `json:"current_password"`
		Email           monad.Maybe[string] `json:"email"`
		Password        monad.Maybe[string] `json:"password"`
	}

	Result struct {
		Token monad.Maybe[domain.SessionToken] // Replaces the one of the session after a new password.
	}
)

func (Command) Name_() string { return "auth.command.update_user" }

func Handler(
	reader domain.UsersReader,
	writer domain.UsersWriter,
	sessions domain.SessionsWriter,
	hasher domain.PasswordHasher,
	attempts domain.Attempts,
	transactions domain.Transactions,
) bus.RequestHandler[Result, Command] {
	return func(ctx context.Context, cmd Command) (result Result, err error) {
		var email domain.Email

		if err := validate.Struct(validate.Of{
			"email": validate.Maybe(cmd.Email, func(mail string) error {
				return validate.Value(mail, &email, domain.EmailFrom)
			}),
			"password": validate.Maybe(cmd.Password, domain.CheckNewPassword),
			"current_password": validate.If(cmd.CurrentPassword == "", func() error {
				return domain.ErrInvalidCurrentPassword
			}),
		}); err != nil {
			return result, err
		}

		user, err := reader.GetByID(ctx, domain.UserID(cmd.ID))

		if err != nil {
			return result, err
		}

		// Counted by session: guessing on one device doesn't stop the others, nor signing in.
		key := "session:" + cmd.SessionID

		if err = attempts.Take(key); err != nil {
			return result, err
		}

		if err = hasher.Compare(cmd.CurrentPassword, user.Password()); err != nil {
			return result, validate.Wrap(domain.ErrInvalidCurrentPassword, "current_password")
		}

		attempts.Clear(key)

		if cmd.Email.HasValue() {
			emailRequirement, err := reader.CheckEmailAvailability(ctx, email, user.ID())

			if err != nil {
				return result, err
			}

			if err = user.HasEmail(emailRequirement); err != nil {
				return result, validate.Wrap(err, "email")
			}
		}

		newPassword, hasNewPassword := cmd.Password.TryGet()

		if hasNewPassword {
			if newPassword == cmd.CurrentPassword || domain.IsPasswordEmail(newPassword, user.Email()) {
				return result, validate.Wrap(domain.ErrPasswordNotAllowed, "password")
			}

			hash, err := hasher.Hash(newPassword)

			if err != nil {
				return result, err
			}

			user.HasPassword(hash)
		}

		err = transactions.InTransaction(ctx, func(ctx context.Context) error {
			if err := writer.Write(ctx, &user); err != nil || !hasNewPassword {
				return err
			}

			current := domain.SessionID(cmd.SessionID)

			if err := sessions.EndSessions(ctx, user.ID(), current); err != nil {
				return err
			}

			token := domain.NewSessionToken()
			result.Token.Set(token)

			return sessions.RenewSession(ctx, current, token.Hash())
		})

		return result, err
	}
}
