package sqlite_test

import (
	"fmt"
	"slices"
	"testing"
	"time"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

func Test_GetSourcesInUse(t *testing.T) {
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	config := domain.NewEnvironmentConfig(target.ID())
	app := fixture.App(fixture.WithAppName("api"), fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))
	other := fixture.App(fixture.WithAppName("blog"), fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))
	ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target), fixture.WithApps(&app, &other))

	insert := func(app domain.App, number int, env domain.Environment, status domain.DeploymentStatus, kind, source string) {
		t.Helper()
		if _, err := ctx.DB.ExecContext(ctx.Context, `
			INSERT INTO deployments (app_id, deployment_number, config_appid, config_appname, config_environment,
				config_target, state_status, source_discriminator, source, requested_at, requested_by)
			VALUES (?, ?, ?, 'app', ?, ?, ?, ?, ?, ?, ?)`,
			app.ID(), number, app.ID(), env, target.ID(), status, kind, source, time.Now().UTC(), user.ID(),
		); err != nil {
			t.Fatal(err)
		}
	}

	const (
		pending   = domain.DeploymentStatusPending
		failed    = domain.DeploymentStatusFailed
		succeeded = domain.DeploymentStatusSucceeded
	)

	insert(app, 1, domain.Production, succeeded, "archive", "replaced")
	insert(app, 2, domain.Production, pending, "archive", "waiting")
	insert(app, 3, domain.Production, succeeded, "archive", "live")
	insert(app, 4, domain.Staging, succeeded, "archive", "live-staging")
	insert(app, 5, domain.Staging, failed, "archive", "latest-staging")
	insert(app, 6, domain.Production, failed, "archive", "old-failure")
	insert(app, 7, domain.Production, failed, "git", "a-branch")
	for i := 8; i < 11; i++ {
		insert(app, i, domain.Production, failed, "archive", fmt.Sprintf("failed-%d", i))
	}
	insert(app, 11, domain.Production, failed, "archive", "failed-10") // Tried again
	insert(other, 1, domain.Production, succeeded, "archive", "not-mine")

	inUse, err := ctx.DeploymentsStore.GetSourcesInUse(ctx.Context, app.ID(), "archive", 2)

	assert.Nil(t, err)
	slices.Sort(inUse)
	assert.DeepEqual(t, []string{"failed-10", "failed-9", "latest-staging", "live", "live-staging", "waiting"}, inUse)
}
