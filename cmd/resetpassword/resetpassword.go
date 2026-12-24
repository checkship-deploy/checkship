package resetpassword

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/checkship-deploy/checkship/internal/auth/app/reset_password"
	authdomain "github.com/checkship-deploy/checkship/internal/auth/domain"
	authinfra "github.com/checkship-deploy/checkship/internal/auth/infra"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/bus/memory"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/checkship-deploy/checkship/pkg/validate"
	"github.com/spf13/cobra"
	"golang.org/x/term"
)

type Options interface {
	ConnectionString() string
}

var errDifferent = errors.New("the two passwords are different, nothing was changed")

// What to say for each reason a password is refused.
var messages = map[error]string{
	authdomain.ErrPasswordTooShort:   "use at least 15 characters",
	authdomain.ErrPasswordTooLong:    "use a shorter one: 72 letters at most, and accented ones count double",
	authdomain.ErrPasswordNotAllowed: "don't use the email of the account as its password",
	apperr.ErrNotFound:               "there is no account yet: start checkship once with ADMIN_EMAIL and ADMIN_PASSWORD, or check the --config path",
}

// The way back in when the password is lost. Works while checkship runs.
func Root(options Options, logger log.Logger) *cobra.Command {
	return &cobra.Command{
		Use:   "reset-password",
		Short: "Choose a new password for the account and sign every device out",
		Long: `Choose a new password for the account and sign every device out.

Asks for the new password without showing it. In a script, send it on the standard input.`,
		Args: cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			password, err := readPassword(cmd.InOrStdin(), cmd.ErrOrStderr())

			if err != nil {
				return err
			}

			b := memory.NewBus()
			db, err := sqlite.Open(options.ConnectionString(), logger, b)

			if err != nil {
				return err
			}

			defer db.Close()

			if _, _, err = authinfra.Setup(logger, db, b); err != nil {
				return err
			}

			email, err := bus.Send(b, cmd.Context(), reset_password.Command{Password: password})

			if err != nil {
				if fields, ok := apperr.As[validate.FieldErrors](err); ok {
					err = fields["password"]
				}

				for reason, message := range messages {
					if errors.Is(err, reason) {
						return errors.New(message)
					}
				}

				return err
			}

			fmt.Fprintf(cmd.OutOrStdout(), "Password changed for %s. Every device is signed out.\n", email)

			return nil
		},
	}
}

func readPassword(in io.Reader, out io.Writer) (string, error) {
	file, isFile := in.(*os.File)

	if !isFile || !term.IsTerminal(int(file.Fd())) {
		line, err := bufio.NewReader(in).ReadString('\n')

		if err != nil && !errors.Is(err, io.EOF) {
			return "", err
		}

		return strings.TrimRight(line, "\r\n"), nil
	}

	ask := func(question string) (string, error) {
		fmt.Fprint(out, question)
		value, err := term.ReadPassword(int(file.Fd()))
		fmt.Fprintln(out)

		return string(value), err
	}

	password, err := ask("New password (15 characters or more): ")

	if err != nil {
		return "", err
	}

	again, err := ask("The same again: ")

	if err != nil {
		return "", err
	}

	if password != again {
		return "", errDifferent
	}

	return password, nil
}
