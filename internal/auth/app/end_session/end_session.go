package end_session

import (
	"context"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/bus"
)

// Sign one device of a user out.
type Command struct {
	bus.Command[bus.UnitType]

	UserID string `json:"-"`
	ID     string `json:"-"`
}

func (Command) Name_() string { return "auth.command.end_session" }

func Handler(writer domain.SessionsWriter) bus.RequestHandler[bus.UnitType, Command] {
	return func(ctx context.Context, cmd Command) (bus.UnitType, error) {
		return bus.Unit, writer.EndSession(ctx, domain.UserID(cmd.UserID), domain.SessionID(cmd.ID))
	}
}
