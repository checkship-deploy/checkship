package backupstorage

import (
	"bytes"
	"context"
	"errors"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	bussqlite "github.com/checkship-deploy/checkship/pkg/bus/sqlite"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
)

type checker struct{ err error }

func (c checker) Check(context.Context, domain.BackupStorageAccess) error { return c.err }

func Test_BackupStorage(t *testing.T) {
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))

	prepare := func(t *testing.T, change func(*domain.BackupStorage)) *fixture.Context {
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target))

		if change != nil {
			store := deploymentsqlite.NewBackupStorageStore(ctx.DB)
			settings := must.Panic(store.Get(ctx.Context))
			change(&settings)
			assert.Nil(t, store.Write(ctx.Context, &settings))
		}

		return ctx
	}
	run := func(ctx *fixture.Context, checkErr error, args ...string) (string, error) {
		var out bytes.Buffer
		cmd := command(ctx.Config, must.Panic(log.NewLogger()), checker{checkErr})
		cmd.SetArgs(append([]string{}, args...))
		cmd.SetOut(&out)
		cmd.SetErr(&out)
		cmd.SilenceUsage = true
		err := cmd.ExecuteContext(ctx.Context)

		return out.String(), err
	}
	builtin := func(setupErr error) func(*domain.BackupStorage) {
		return func(s *domain.BackupStorage) {
			s.UseBuiltin(target.ID(), "key", "secret")
			s.BuiltinConfigured(s.Version(), "checkship-storage:7070", false, setupErr)
		}
	}

	for name, c := range map[string]struct {
		change   func(*domain.BackupStorage)
		checkErr error
		want     string
	}{
		"should say when nothing was set up": {nil, nil, "mode=local\nstate=none\nerror=\n"},
		"should be ready with the data folder only, once chosen": {
			func(s *domain.BackupStorage) { s.UseDataFolderOnly() }, errors.New("not asked"), "mode=local\nstate=ready\nerror=\n",
		},
		"should say when it is being set up": {
			func(s *domain.BackupStorage) { s.UseBuiltin(target.ID(), "key", "secret") }, errors.New("not asked"), "mode=builtin\nstate=configuring\nerror=\n",
		},
		"should be ready when it answers": {builtin(nil), nil, "mode=builtin\nstate=ready\nerror=\n"},
		"should not trust a setup that worked once": {
			builtin(nil), domain.ErrStorageUnreachable, "mode=builtin\nstate=unreachable\nerror=storage_unreachable\n",
		},
		"should say why a setup failed": {
			builtin(domain.ErrStorageUnreachable), nil, "mode=builtin\nstate=failed\nerror=storage_unreachable\n",
		},
	} {
		t.Run(name, func(t *testing.T) {
			out, err := run(prepare(t, c.change), c.checkErr)

			assert.Nil(t, err)
			assert.Equal(t, c.want+"helper_image=busybox:1.37\n", out)
		})
	}

	t.Run("should queue the setup of the built-in storage for the server", func(t *testing.T) {
		ctx := prepare(t, builtin(nil))
		_, err := run(ctx, domain.ErrStorageUnreachable, "--again")

		assert.Nil(t, err)
		// Writing the settings queues nothing here: the handlers are not registered in this test
		jobs := must.Panic(bussqlite.NewScheduledJobsStore(ctx.DB).GetAllJobs(ctx.Context, bus.GetJobsFilters{}))
		assert.HasLength(t, 1, jobs.Data)
	})

	t.Run("should not set up a storage it doesn't run", func(t *testing.T) {
		_, err := run(prepare(t, func(s *domain.BackupStorage) { s.UseDataFolderOnly() }), nil, "--again")
		assert.NotNil(t, err)
	})
}
