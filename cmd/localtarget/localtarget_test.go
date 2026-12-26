package localtarget_test

import (
	"bytes"
	"errors"
	"testing"

	"github.com/checkship-deploy/checkship/cmd/localtarget"
	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/provider/docker"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	bussqlite "github.com/checkship-deploy/checkship/pkg/bus/sqlite"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
)

func Test_LocalTarget(t *testing.T) {
	run := func(ctx *fixture.Context, args ...string) (string, error) {
		var out bytes.Buffer
		cmd := localtarget.Root(ctx.Config, must.Panic(log.NewLogger()))
		cmd.SetArgs(args)
		cmd.SetOut(&out)
		cmd.SetErr(&out)
		cmd.SilenceUsage = true
		err := cmd.ExecuteContext(ctx.Context)

		return out.String(), err
	}
	prepare := func(t *testing.T) (*fixture.Context, domain.Target) {
		user := authfixture.User()
		target := must.Panic(domain.NewTarget("This machine", domain.NewProviderConfigRequirement(docker.Data{}, true), user.ID()))

		return fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target)), target
	}

	t.Run("should say there is none", func(t *testing.T) {
		out, err := run(fixture.PrepareDatabase(t))

		assert.Nil(t, err)
		assert.Equal(t, "state=none\n", out)
	})

	t.Run("should show the error of a failed setup on one line", func(t *testing.T) {
		ctx, target := prepare(t)
		saved := must.Panic(ctx.TargetsStore.GetByID(ctx.Context, target.ID()))
		saved.Configured(saved.CurrentVersion(), nil, errors.New("port is\nalready allocated"))
		assert.Nil(t, ctx.TargetsStore.Write(ctx.Context, &saved))

		out, err := run(ctx)

		assert.Nil(t, err)
		assert.Equal(t, "name=This machine\naddress=\nstate=failed\nerror=port is already allocated\n", out)
	})

	t.Run("should change the address and queue the setup for the server", func(t *testing.T) {
		ctx, _ := prepare(t)
		out, err := run(ctx, "--address", "https://example.com")

		assert.Nil(t, err)
		assert.Equal(t, "name=This machine\naddress=https://example.com\nstate=configuring\nerror=\n", out)
		jobs := must.Panic(bussqlite.NewScheduledJobsStore(ctx.DB).GetAllJobs(ctx.Context, bus.GetJobsFilters{}))
		assert.HasLength(t, 1, jobs.Data)

		_, err = run(ctx, "--address", "example.com")
		assert.NotNil(t, err)
	})
}
