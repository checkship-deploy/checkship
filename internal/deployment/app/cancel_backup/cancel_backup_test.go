package cancel_backup_test

import (
	"context"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/backup_volumes"
	"github.com/checkship-deploy/checkship/internal/deployment/app/cancel_backup"
	"github.com/checkship-deploy/checkship/internal/deployment/app/delete_backup"
	"github.com/checkship-deploy/checkship/internal/deployment/app/restore_volumes"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/backupstore"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/must"
)

type jobs struct {
	err       error
	cancelled []string
}

func (j *jobs) Cancel(_ context.Context, name, resource string) error {
	j.cancelled = append(j.cancelled, name+" "+resource)
	return j.err
}

type dataDir string

func (d dataDir) DataDir() string { return string(d) }

func Test_CancelBackup(t *testing.T) {
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	config := domain.NewEnvironmentConfig(target.ID())
	app := fixture.App(fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))

	arrange := func(t *testing.T) (*fixture.Context, domain.Backup, domain.Backup, domain.Restore) {
		waiting := must.Panic(domain.NewBackup(app, domain.Production, domain.BackupTriggerManual, nil, true, user.ID()))
		done := must.Panic(domain.NewBackup(app, domain.Production, domain.BackupTriggerManual, nil, true, user.ID()))
		done.Succeeded(domain.BackupResult{}, domain.BackupCopies{Local: true})
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target), fixture.WithApps(&app), fixture.WithBackups(&waiting, &done))
		restore := must.Panic(domain.NewRestore(done, app, domain.Production, nil, true, user.ID()))
		assert.Nil(t, ctx.RestoresStore.Write(ctx.Context, &restore))
		return ctx, waiting, done, restore
	}

	t.Run("should tell the backup or the restore when its job is cancelled, from anywhere", func(t *testing.T) {
		ctx, backup, _, restore := arrange(t)
		handler := cancel_backup.OnJobCancelledHandler(ctx.BackupsStore, ctx.BackupsStore, ctx.RestoresStore, ctx.RestoresStore)

		assert.Nil(t, handler(ctx.Context, bus.JobCancelled{MessageName: backup_volumes.Command{}.Name_(), ResourceID: string(backup.ID())}))
		assert.Nil(t, handler(ctx.Context, bus.JobCancelled{MessageName: restore_volumes.Command{}.Name_(), ResourceID: string(restore.ID())}))
		assert.Nil(t, handler(ctx.Context, bus.JobCancelled{MessageName: backup_volumes.Command{}.Name_(), ResourceID: "gone"}))
		assert.Nil(t, handler(ctx.Context, bus.JobCancelled{MessageName: "deployment.command.deploy", ResourceID: "x"}))

		assert.Equal(t, "cancelled", ptr(must.Panic(ctx.BackupsStore.GetByID(ctx.Context, backup.ID()))).ErrorCode().MustGet())
		assert.Equal(t, "cancelled", ptr(must.Panic(ctx.RestoresStore.GetByID(ctx.Context, restore.ID()))).ErrorCode().MustGet())
	})

	t.Run("should free a backup that lost its job", func(t *testing.T) {
		ctx, backup, _, _ := arrange(t)
		queue := &jobs{err: apperr.ErrNotFound}

		_, err := cancel_backup.Handler(ctx.BackupsStore, ctx.BackupsStore, queue)(ctx.Context, cancel_backup.Command{ID: string(backup.ID())})

		assert.Nil(t, err)
		assert.Equal(t, "deployment.command.backup_volumes "+string(backup.ID()), queue.cancelled[0])
		assert.Equal(t, domain.BackupStatusFailed, ptr(must.Panic(ctx.BackupsStore.GetByID(ctx.Context, backup.ID()))).Status())
	})

	t.Run("should refuse once it has started", func(t *testing.T) {
		ctx, backup, done, restore := arrange(t)
		queue := &jobs{err: bus.ErrJobStarted}

		_, err := cancel_backup.Handler(ctx.BackupsStore, ctx.BackupsStore, queue)(ctx.Context, cancel_backup.Command{ID: string(backup.ID())})
		assert.ErrorIs(t, domain.ErrBackupStarted, err)
		assert.Equal(t, domain.BackupStatusPending, ptr(must.Panic(ctx.BackupsStore.GetByID(ctx.Context, backup.ID()))).Status())

		_, err = cancel_backup.RestoreHandler(ctx.RestoresStore, ctx.RestoresStore, queue)(ctx.Context, cancel_backup.RestoreCommand{BackupID: string(done.ID()), ID: string(restore.ID())})
		assert.ErrorIs(t, domain.ErrBackupStarted, err)
	})

	t.Run("should not find a restore under another backup", func(t *testing.T) {
		ctx, backup, _, restore := arrange(t)
		queue := &jobs{}
		_, err := cancel_backup.RestoreHandler(ctx.RestoresStore, ctx.RestoresStore, queue)(ctx.Context, cancel_backup.RestoreCommand{BackupID: string(backup.ID()), ID: string(restore.ID())})
		assert.ErrorIs(t, apperr.ErrNotFound, err)
		assert.HasLength(t, 0, queue.cancelled)
	})

	t.Run("should not delete a backup a restore needs", func(t *testing.T) {
		ctx, _, done, restore := arrange(t)
		handler := delete_backup.Handler(ctx.BackupsStore, ctx.BackupsStore, ctx.RestoresStore, backupstore.New(dataDir(t.TempDir()), nil))

		_, err := handler(ctx.Context, delete_backup.Command{ID: string(done.ID())})
		assert.ErrorIs(t, domain.ErrBackupInUse, err)

		stored := must.Panic(ctx.RestoresStore.GetByID(ctx.Context, restore.ID()))
		assert.Nil(t, stored.Cancel())
		assert.Nil(t, ctx.RestoresStore.Write(ctx.Context, &stored))
		_, err = handler(ctx.Context, delete_backup.Command{ID: string(done.ID())})
		assert.Nil(t, err)
	})
}

func ptr[T any](v T) *T { return &v }
