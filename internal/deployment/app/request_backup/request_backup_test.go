package request_backup_test

import (
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/request_backup"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/monad"
	"github.com/checkship-deploy/checkship/pkg/must"
)

func Test_RequestBackup(t *testing.T) {
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	config := domain.NewEnvironmentConfig(target.ID())
	app := fixture.App(fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))
	ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target), fixture.WithApps(&app))
	handler := request_backup.Handler(ctx.AppsStore, ctx.BackupsStore)

	stops := func(cmd request_backup.Command) bool {
		cmd.AppID, cmd.Environment = string(app.ID()), "production"
		id := must.Panic(handler(ctx.Context, cmd))
		backup := must.Panic(ctx.BackupsStore.GetByID(ctx.Context, domain.BackupID(id)))
		return backup.StopContainers()
	}

	t.Run("should stop the containers unless asked not to", func(t *testing.T) {
		assert.True(t, stops(request_backup.Command{}))
		assert.True(t, stops(request_backup.Command{StopContainers: monad.Value(true)}))
		assert.False(t, stops(request_backup.Command{StopContainers: monad.Value(false)}))
	})
}
