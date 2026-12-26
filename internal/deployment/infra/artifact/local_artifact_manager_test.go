package artifact_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/checkship-deploy/checkship/cmd/config"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/artifact"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/source/raw"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
	"github.com/checkship-deploy/checkship/pkg/ostools"
)

func Test_LocalArtifactManager(t *testing.T) {
	logger := must.Panic(log.NewLogger())
	env := domain.NewEnvironmentConfigRequirement(domain.NewEnvironmentConfig("1"), true, true)
	app := must.Panic(domain.NewApp("my-app", env, env, "some-uid"))
	depl := must.Panic(app.NewDeployment(1, raw.Data(""), domain.Production, "some-uid"))

	var dataDir string

	sut := func() domain.ArtifactManager {
		opts := config.Default(config.WithTestDefaults())
		dataDir = opts.DataDir()

		t.Cleanup(func() {
			os.RemoveAll(opts.DataDir())
		})

		return artifact.NewLocal(opts, logger)
	}

	t.Run("should correctly prepare a build directory", func(t *testing.T) {
		manager := sut()

		ctx, err := manager.PrepareBuild(context.Background(), depl)
		assert.Nil(t, err)
		assert.NotNil(t, logger)

		defer ctx.Logger().Close()

		_, err = os.ReadDir(ctx.BuildDirectory())
		assert.Nil(t, err)
	})

	t.Run("should correctly cleanup an app directory", func(t *testing.T) {
		manager := sut()

		ctx, err := manager.PrepareBuild(context.Background(), depl)
		assert.Nil(t, err)

		ctx.Logger().Close() // Do not defer or else the directory will be locked

		mine := filepath.Join(artifact.ArchivesPath(dataDir, app.ID()), "1.tar.gz")
		other := filepath.Join(artifact.ArchivesPath(dataDir, "another-app"), "1.tar.gz")
		assert.Nil(t, ostools.WriteFile(mine, nil))
		assert.Nil(t, ostools.WriteFile(other, nil))

		err = manager.Cleanup(context.Background(), app.ID())
		assert.Nil(t, err)

		_, err = os.ReadDir(ctx.BuildDirectory())
		assert.True(t, os.IsNotExist(err))
		_, err = os.Stat(mine)
		assert.True(t, os.IsNotExist(err))
		_, err = os.Stat(other)
		assert.Nil(t, err)
	})
}
