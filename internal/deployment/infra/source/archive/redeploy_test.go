package archive_test

import (
	"archive/tar"
	"os"
	"path/filepath"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/promote"
	"github.com/checkship-deploy/checkship/internal/deployment/app/queue_deployment"
	"github.com/checkship-deploy/checkship/internal/deployment/app/redeploy"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/source/archive"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
)

// Updating checkship recreates its container: only the data directory is still there.
func Test_ArchiveAfterUpdate(t *testing.T) {
	tmp := t.TempDir()
	t.Setenv("TMPDIR", tmp)

	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	config := domain.NewEnvironmentConfig(target.ID())
	app := fixture.App(fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))
	data := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target), fixture.WithApps(&app))
	ctx, store := data.Context, data.DeploymentsStore
	logger := must.Panic(log.NewLogger())

	number, err := queue_deployment.Handler(data.AppsStore, store, store, archive.New(data.Config, store, logger))(ctx,
		queue_deployment.Command{
			AppID:       string(app.ID()),
			Environment: string(domain.Staging),
			Source:      upload(t, targz(t, entry{name: "compose.yml", typ: tar.TypeReg, body: "services: {}"})),
		})
	assert.Nil(t, err)

	assert.Nil(t, os.RemoveAll(tmp))
	assert.Nil(t, os.Mkdir(tmp, 0o755))
	src := archive.New(data.Config, store, logger)

	extracts := func(t *testing.T, number int) {
		t.Helper()
		depl, err := store.GetByID(ctx, domain.DeploymentIDFrom(app.ID(), domain.DeploymentNumber(number)))
		assert.Nil(t, err)
		build := t.TempDir()
		assert.Nil(t, src.Fetch(ctx, domain.NewDeploymentContext(build, discardLogger{}), depl))
		assert.Equal(t, "services: {}", string(must.Panic(os.ReadFile(filepath.Join(build, "compose.yml")))))
	}

	t.Run("should redeploy", func(t *testing.T) {
		n, err := redeploy.Handler(data.AppsStore, store, store)(ctx, redeploy.Command{AppID: string(app.ID()), DeploymentNumber: number})
		assert.Nil(t, err)
		extracts(t, n)
	})

	t.Run("should promote", func(t *testing.T) {
		n, err := promote.Handler(data.AppsStore, store, store)(ctx, promote.Command{AppID: string(app.ID()), DeploymentNumber: number})
		assert.Nil(t, err)
		extracts(t, n)
	})

	t.Run("should redeploy when the settings change", func(t *testing.T) {
		n, err := store.GetNextDeploymentNumber(ctx, app.ID())
		assert.Nil(t, err)
		assert.Nil(t, redeploy.OnAppEnvChangedHandler(data.AppsStore, store, store)(ctx, domain.AppEnvChanged{
			ID: app.ID(), Environment: domain.Staging,
		}))
		extracts(t, int(n))
	})
}
