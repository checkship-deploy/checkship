package expose_checkship_container_test

import (
	"context"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/expose_checkship_container"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/must"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

type localProvider struct{ exposed []string }

func (p *localProvider) PrepareLocal(context.Context) (domain.ProviderConfig, error) {
	return fixture.ProviderConfig(fixture.WithFingerprint("")), nil
}

func (p *localProvider) Expose(_ context.Context, _ domain.Target, container string) error {
	p.exposed = append(p.exposed, container)
	return nil
}

func Test_ExposeCheckshipContainer(t *testing.T) {
	cmd := expose_checkship_container.Command{Container: "checkship", Url: "https://example.com"}

	t.Run("should refuse an address that is not one", func(t *testing.T) {
		user := authfixture.User()
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user))

		_, err := expose_checkship_container.Handler(ctx.TargetsStore, ctx.TargetsStore, &localProvider{})(ctx.Context,
			expose_checkship_container.Command{Container: "checkship", Url: "example"})

		assert.ValidationError(t, validate.FieldErrors{"url": domain.ErrInvalidUrl}, err)
	})

	t.Run("should create the target and leave its setup, which may fail, to its job", func(t *testing.T) {
		user := authfixture.User()
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user))
		provider := &localProvider{}

		_, err := expose_checkship_container.Handler(ctx.TargetsStore, ctx.TargetsStore, provider)(ctx.Context, cmd)

		assert.Nil(t, err)
		target := must.Panic(ctx.TargetsStore.GetLocalTarget(ctx.Context))
		assert.Equal(t, "https://example.com", must.Panic(target.Url().MustGet().Value()).(string))
		assert.ErrorIs(t, domain.ErrTargetConfigurationInProgress, target.CheckAvailability())
		assert.HasLength(t, 0, provider.exposed)
	})

	t.Run("should only attach the container to a target that exists", func(t *testing.T) {
		user := authfixture.User()
		target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()), fixture.WithProviderConfig(fixture.ProviderConfig(fixture.WithFingerprint(""))))
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target))
		provider := &localProvider{}

		_, err := expose_checkship_container.Handler(ctx.TargetsStore, ctx.TargetsStore, provider)(ctx.Context, cmd)

		assert.Nil(t, err)
		existing := must.Panic(ctx.TargetsStore.GetLocalTarget(ctx.Context))
		assert.True(t, existing.IsManual())
		assert.DeepEqual(t, []string{"checkship"}, provider.exposed)
	})
}
