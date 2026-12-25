package end_other_sessions

import (
	"context"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/bus"
)

// Sign every device of a user out, except the one asking.
type Command struct {
	bus.Command[bus.UnitType]

	UserID  string `json:"-"`
	Current string `json:"-"`
}

func (Command) Name_() string { return "auth.command.end_other_sessions" }

func Handler(writer domain.SessionsWriter) bus.RequestHandler[bus.UnitType, Command] {
	return func(ctx context.Context, cmd Command) (bus.UnitType, error) {
		return bus.Unit, writer.EndSessions(ctx, domain.UserID(cmd.UserID), domain.SessionID(cmd.Current))
	}
}
