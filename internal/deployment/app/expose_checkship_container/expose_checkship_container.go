package expose_checkship_container

import (
	"context"
	"errors"

	"github.com/checkship-deploy/checkship/internal/deployment/app/local_target"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/monad"
	"github.com/checkship-deploy/checkship/pkg/validate"
	"github.com/checkship-deploy/checkship/pkg/validate/strings"
)

type (
	// Expose checkship container using a local target configuration.
	// If a local target already exists, it will not be modified but only use
	// to attach the container to it. Else its setup, which is queued, attaches it.
	Command struct {
		bus.Command[bus.UnitType]

		Container string `json:"container"`
		Url       string `json:"url"`
	}

	LocalProvider interface {
		local_target.Provider

		Expose(context.Context, domain.Target, string) error // Attach the given container name to the given target
	}
)

func (Command) Name_() string { return "deployment.command.expose_checkship_container" }

func Handler(
	reader domain.TargetsReader,
	writer domain.TargetsWriter,
	provider LocalProvider,
) bus.RequestHandler[bus.UnitType, Command] {
	return func(ctx context.Context, cmd Command) (bus.UnitType, error) {
		var url domain.Url

		if err := validate.Struct(validate.Of{
			"container": validate.Field(cmd.Container, strings.Required),
			"url":       validate.Value(cmd.Url, &url, domain.TargetUrlFrom),
		}); err != nil {
			return bus.Unit, err
		}

		target, err := reader.GetLocalTarget(ctx)

		if errors.Is(err, apperr.ErrNotFound) {
			_, err = local_target.Create(ctx, reader, writer, provider, monad.Value(url))

			return bus.Unit, err
		}

		if err != nil {
			return bus.Unit, err
		}

		// Target already exists, just attach the container to the appropriate network
		return bus.Unit, provider.Expose(ctx, target, cmd.Container)
	}
}
