// Package local_target creates the target of the machine checkship runs on.
package local_target

import (
	"context"

	auth "github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/monad"
)

// Name of the target checkship creates by itself, the one the documentation and the installer use.
const Name = "This machine"

type Provider interface {
	PrepareLocal(context.Context) (domain.ProviderConfig, error) // Prepare a local provider configuration
}

// Create the target of this machine. With an url, checkship runs its proxy and gives each
// application an address below it. Without, the user routes the traffic. Its setup is queued like
// the one of any other target, so a setup that fails is shown on its page and can be tried again.
func Create(
	ctx context.Context,
	reader domain.TargetsReader,
	writer domain.TargetsWriter,
	provider Provider,
	url monad.Maybe[domain.Url],
) (target domain.Target, err error) {
	config, err := provider.PrepareLocal(ctx)

	if err != nil {
		return target, err
	}

	configRequirement, err := reader.CheckConfigAvailability(ctx, config)

	if err != nil {
		return target, err
	}

	if target, err = domain.NewTarget(Name, configRequirement, auth.CurrentUser(ctx).MustGet()); err != nil {
		return target, err
	}

	if value, isSet := url.TryGet(); isSet {
		urlRequirement, err := reader.CheckUrlAvailability(ctx, value)

		if err != nil {
			return target, err
		}

		if err = target.ExposeServicesAutomatically(urlRequirement); err != nil {
			return target, err
		}
	}

	return target, writer.Write(ctx, &target)
}
