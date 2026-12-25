package request_target_cleanup_test

import (
	"context"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/request_target_cleanup"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/bus/spy"
	shared "github.com/checkship-deploy/checkship/pkg/domain"
)

func Test_RequestTargetCleanup(t *testing.T) {

	arrange := func(tb testing.TB, seed ...fixture.SeedBuilder) (
		bus.RequestHandler[bus.UnitType, request_target_cleanup.Command],
		context.Context,
		spy.Dispatcher,
	) {
		context := fixture.PrepareDatabase(tb, seed...)
		return request_target_cleanup.Handler(context.TargetsStore, context.TargetsStore, context.AppsStore), context.Context, context.Dispatcher
	}

	t.Run("should returns an error if the target does not exist", func(t *testing.T) {
		handler, ctx, _ := arrange(t)

		_, err := handler(ctx, request_target_cleanup.Command{
			ID: "some-id",
		})

		assert.ErrorIs(t, apperr.ErrNotFound, err)
	})

	t.Run("should returns an error if the target has still apps using it", func(t *testing.T) {
		user := authfixture.User()
		target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
		target.Configured(target.CurrentVersion(), nil, nil)
		app := fixture.App(
			fixture.WithAppCreatedBy(user.ID()),
			fixture.WithEnvironmentConfig(
				domain.NewEnvironmentConfig(target.ID()),
				domain.NewEnvironmentConfig(target.ID()),
			),
		)
		handler, ctx, _ := arrange(t,
			fixture.WithUsers(&user),
			fixture.WithTargets(&target),
			fixture.WithApps(&app),
		)

		_, err := handler(ctx, request_target_cleanup.Command{
			ID: string(target.ID()),
		})

		assert.ErrorIs(t, domain.ErrTargetInUse, err)
	})

	t.Run("should returns an error if the target is configuring", func(t *testing.T) {
		user := authfixture.User()
		target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
		handler, ctx, _ := arrange(t,
			fixture.WithUsers(&user),
			fixture.WithTargets(&target),
		)

		_, err := handler(ctx, request_target_cleanup.Command{
			ID: string(target.ID()),
		})

		assert.ErrorIs(t, domain.ErrTargetConfigurationInProgress, err)
	})

	t.Run("should correctly mark the target for cleanup", func(t *testing.T) {
		user := authfixture.User()
		target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
		target.Configured(target.CurrentVersion(), nil, nil)
		handler, ctx, dispatcher := arrange(t,
			fixture.WithUsers(&user),
			fixture.WithTargets(&target),
		)

		_, err := handler(ctx, request_target_cleanup.Command{
			ID: string(target.ID()),
		})

		assert.Nil(t, err)
		assert.HasLength(t, 1, dispatcher.Signals())
		requested := assert.Is[domain.TargetCleanupRequested](t, dispatcher.Signals()[0])
		assert.Equal(t, domain.TargetCleanupRequested{
			ID:        target.ID(),
			Requested: shared.ActionFrom(user.ID(), assert.NotZero(t, requested.Requested.At())),
		}, requested)
	})

	t.Run("should keep a target that still has backups of a built-in storage used before", func(t *testing.T) {
		user := authfixture.User()
		target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
		target.Configured(target.CurrentVersion(), nil, nil)
		other := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
		config := domain.NewEnvironmentConfig(other.ID())
		app := fixture.App(fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target, &other), fixture.WithApps(&app))
		store := deploymentsqlite.NewBackupStorageStore(ctx.DB)
		handler := request_target_cleanup.Handler(ctx.TargetsStore, ctx.TargetsStore, ctx.AppsStore, store)

		settings, err := store.Get(ctx.Context)
		assert.Nil(t, err)
		settings.UseBuiltin(target.ID(), "key", "secret")
		backup, err := domain.NewBackup(app, domain.Production, domain.BackupTriggerManual, nil, true, user.ID())
		assert.Nil(t, err)
		backup.Succeeded(domain.BackupResult{}, domain.BackupCopies{Stored: true, Storage: settings.ID()})
		assert.Nil(t, ctx.BackupsStore.Write(ctx.Context, &backup))
		settings.UseDataFolderOnly()
		assert.Nil(t, store.Write(ctx.Context, &settings))

		_, err = handler(ctx.Context, request_target_cleanup.Command{ID: string(target.ID())})
		assert.ErrorIs(t, request_target_cleanup.ErrTargetHostsBackupStorage, err)

		stored, err := ctx.BackupsStore.GetByID(ctx.Context, backup.ID())
		assert.Nil(t, err)
		assert.Nil(t, stored.HasCopies(domain.BackupCopies{Local: true})) // Moved away
		assert.Nil(t, ctx.BackupsStore.Write(ctx.Context, &stored))
		_, err = handler(ctx.Context, request_target_cleanup.Command{ID: string(target.ID())})
		assert.Nil(t, err)
	})
}
