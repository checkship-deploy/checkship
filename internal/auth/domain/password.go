package domain

import (
	"context"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/checkship-deploy/checkship/pkg/apperr"
)

const (
	passwordMinLength = 15 // Characters. The password is the only protection of the account.
	passwordMaxBytes  = 72 // bcrypt can't use more.
)

var (
	ErrInvalidCurrentPassword = apperr.New("invalid_current_password")
	ErrPasswordTooShort       = apperr.New("password_too_short")
	ErrPasswordTooLong        = apperr.New("password_too_long")
	ErrPasswordNotAllowed     = apperr.New("password_not_allowed")
)

// Checks a password someone chooses. The existing ones keep working, whatever their length.
func CheckNewPassword(password string) error {
	if utf8.RuneCountInString(password) < passwordMinLength {
		return ErrPasswordTooShort
	}

	if len(password) > passwordMaxBytes {
		return ErrPasswordTooLong
	}

	return nil
}

// The first thing someone would try.
func IsPasswordEmail(password string, email Email) bool {
	return strings.EqualFold(password, string(email))
}

type (
	// Slows password guessing down.
	Attempts interface {
		// Counts one more try for this key, before checking it, so tries sent together count too.
		// Fails with TooManyAttempts when the key has to wait.
		Take(key string) error
		// The try was right: forget the previous ones.
		Clear(key string)
	}

	TooManyAttempts struct {
		Wait time.Duration
	}

	// Runs the function in a transaction: everything it writes is stored, or nothing.
	Transactions interface {
		InTransaction(context.Context, func(context.Context) error) error
	}
)

func (TooManyAttempts) Error() string { return "too_many_attempts" }
