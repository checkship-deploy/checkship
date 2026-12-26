package configure_storage_test

import (
	"context"
	"errors"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/configure_storage"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
)

type options struct{}

func (options) BuiltinStorageImage() string { return "versity/versitygw:v1.11.0" }

type jobs struct{ queued []bus.Schedulable }

func (j *jobs) Queue(_ context.Context, msg bus.Schedulable, _ ...bus.JobOptions) error {
	j.queued = append(j.queued, msg)
	return nil
}

type fakeProvider struct {
	domain.Provider
	err       error
	endpoints []domain.StorageEndpoint
}

func (p *fakeProvider) SetupStorage(context.Context, domain.Target, domain.BuiltinStorageSpec) ([]domain.StorageEndpoint, error) {
	return p.endpoints, p.err
}

// Answers only on the given endpoint.
type fakeChecker struct{ answers string }

func (c fakeChecker) Check(_ context.Context, access domain.BackupStorageAccess) error {
	if access.Endpoint == c.answers {
		return nil
	}
	return errors.New("connection refused")
}

func Test_ConfigureStorage(t *testing.T) {
	logger := must.Panic(log.NewLogger())
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))

	run := func(t *testing.T, provider *fakeProvider, checker fakeChecker) (domain.BackupStorage, error) {
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target))
		store := deploymentsqlite.NewBackupStorageStore(ctx.DB)
		settings := must.Panic(store.Get(ctx.Context))
		settings.UseBuiltin(target.ID(), "key", "secret")
		assert.Nil(t, store.Write(ctx.Context, &settings))
		settings = must.Panic(store.Get(ctx.Context))

		handler := configure_storage.Handler(store, store, ctx.TargetsStore, provider, checker, options{}, logger)
		_, err := handler(ctx.Context, configure_storage.Command{Version: settings.Version()})

		return must.Panic(store.Get(ctx.Context)), err
	}

	t.Run("should keep the first endpoint that answers", func(t *testing.T) {
		got, err := run(t, &fakeProvider{endpoints: []domain.StorageEndpoint{
			{Address: "checkship-storage:7070"},
			{Address: "127.0.0.1:7070"},
		}}, fakeChecker{answers: "127.0.0.1:7070"})

		assert.Nil(t, err)
		assert.Equal(t, domain.BackupStorageReady, got.Status())
		assert.Equal(t, "127.0.0.1:7070", got.Access().Endpoint)
	})

	t.Run("should record a failed setup as failed, and be tried again", func(t *testing.T) {
		setupErr := errors.New("network not found")
		got, err := run(t, &fakeProvider{err: setupErr}, fakeChecker{})

		assert.ErrorIs(t, setupErr, err) // An error is what makes the scheduler run it again

		assert.Equal(t, domain.BackupStorageFailed, got.Status())
		assert.Equal(t, "", got.Access().Endpoint)
		assert.True(t, got.ErrorCode().HasValue())
	})
}

func Test_CheckStorage(t *testing.T) {
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	builtin := func(setupErr error) func(*domain.BackupStorage) {
		return func(s *domain.BackupStorage) {
			s.UseBuiltin(target.ID(), "key", "secret")
			s.BuiltinConfigured(s.Version(), "checkship-storage:7070", false, setupErr)
		}
	}

	for name, c := range map[string]struct {
		change  func(*domain.BackupStorage)
		answers string
		queued  int
	}{
		"should set the storage up again when it stops answering": {builtin(nil), "", 1},
		"should leave a storage that answers alone":               {builtin(nil), "checkship-storage:7070", 0},
		"should leave a failed setup to its own retries":          {builtin(errors.New("no network")), "", 0},
		"should leave a storage it doesn't run alone": {func(s *domain.BackupStorage) {
			s.UseExternal(domain.BackupStorageAccess{Endpoint: "s3.example.test", Bucket: "backups", AccessKey: "key", SecretKey: "secret"})
		}, "", 0},
	} {
		t.Run(name, func(t *testing.T) {
			ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target))
			store := deploymentsqlite.NewBackupStorageStore(ctx.DB)
			settings := must.Panic(store.Get(ctx.Context))
			c.change(&settings)
			assert.Nil(t, store.Write(ctx.Context, &settings))
			before := must.Panic(store.GetProblem(ctx.Context, settings.ID()))
			queue := &jobs{}

			_, err := configure_storage.CheckHandler(store, store, fakeChecker{c.answers}, queue, must.Panic(log.NewLogger()))(ctx.Context, configure_storage.CheckCommand{})

			assert.Nil(t, err)
			assert.HasLength(t, c.queued, queue.queued)

			problem := must.Panic(store.GetProblem(ctx.Context, settings.ID()))

			if c.queued == 1 {
				assert.True(t, problem.HasValue()) // The dashboard no longer says that it works
			} else {
				assert.Equal(t, before, problem)
			}
		})
	}
}
