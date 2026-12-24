package reset_password

import (
	"context"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

// Gives the first account a new password and signs every device out. Only for the command
// line: whoever can run it can already read and write the database.
// Returns the email of the account.
type Command struct {
	bus.Command[string]

	Password string `json:"-"`
}

func (Command) Name_() string { return "auth.command.reset_password" }

func Handler(
	reader domain.UsersReader,
	writer domain.UsersWriter,
	sessions domain.SessionsWriter,
	hasher domain.PasswordHasher,
	transactions domain.Transactions,
) bus.RequestHandler[string, Command] {
	return func(ctx context.Context, cmd Command) (string, error) {
		if err := domain.CheckNewPassword(cmd.Password); err != nil {
			return "", validate.Wrap(err, "password")
		}

		user, err := reader.GetAdminUser(ctx)

		if err != nil {
			return "", err
		}

		if domain.IsPasswordEmail(cmd.Password, user.Email()) {
			return "", validate.Wrap(domain.ErrPasswordNotAllowed, "password")
		}

		hash, err := hasher.Hash(cmd.Password)

		if err != nil {
			return "", err
		}

		user.HasPassword(hash)

		return string(user.Email()), transactions.InTransaction(ctx, func(ctx context.Context) error {
			if err := writer.Write(ctx, &user); err != nil {
				return err
			}

			return sessions.EndSessions(ctx, user.ID())
		})
	}
}
