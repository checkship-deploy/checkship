package move_backups_test

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/configure_storage"
	"github.com/checkship-deploy/checkship/internal/deployment/app/move_backups"
	"github.com/checkship-deploy/checkship/internal/deployment/app/store_backup"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/backupstore"
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/event"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
)

type (
	options string

	bucket struct {
		objects map[string]string
		err     error
	}

	// Every storage there is, whatever checkship knows of them.
	buckets struct {
		settings domain.BackupStorageReader
		all      map[domain.StorageID]*bucket
	}

	provider struct {
		domain.Provider
		removed []domain.TargetID
	}

	jobs struct{ queued []bus.Schedulable }
)

func (j *jobs) Queue(_ context.Context, msg bus.Schedulable, _ ...bus.JobOptions) error {
	j.queued = append(j.queued, msg)
	return nil
}

func (o options) DataDir() string { return string(o) }

func (b *bucket) Put(_ context.Context, key string, r io.Reader, _ int64) error {
	if b.err != nil {
		return b.err
	}
	b.objects[key] = string(must.Panic(io.ReadAll(r)))
	return nil
}

func (b *bucket) Get(_ context.Context, key string) (io.ReadCloser, int64, error) {
	content, found := b.objects[key]
	if b.err != nil || !found {
		return nil, 0, errors.Join(b.err, errors.New("NoSuchKey"))
	}
	return io.NopCloser(bytes.NewReader([]byte(content))), int64(len(content)), nil
}

func (b *bucket) Remove(_ context.Context, key string) error {
	delete(b.objects, key)
	return b.err
}

func (b buckets) Current(ctx context.Context) (backupstore.Current, error) {
	settings := must.Panic(b.settings.Get(ctx))
	access, err := settings.Remote()
	if err != nil || !access.HasValue() {
		return backupstore.Current{}, err
	}
	return backupstore.Current{ID: settings.ID(), Remote: b.all[settings.ID()], KeepLocal: settings.KeepLocal()}, nil
}

func (b buckets) Get(ctx context.Context, id domain.StorageID) (backupstore.Remote, error) {
	if _, err := b.settings.GetAccess(ctx, id); err != nil {
		return nil, domain.ErrStorageUnreachable
	}
	return b.all[id], nil
}

func (b buckets) Check(ctx context.Context, _ domain.BackupStorageAccess) error {
	return b.all[must.Panic(b.settings.Get(ctx)).ID()].err
}

func (p *provider) RemoveStorage(_ context.Context, target domain.Target) error {
	p.removed = append(p.removed, target.ID())
	return nil
}

func Test_MoveBackups(t *testing.T) {
	const one, two = domain.StorageID("external:one.example.com/backups/"), domain.StorageID("external:two.example.com/backups/")

	logger := must.Panic(log.NewLogger())
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	config := domain.NewEnvironmentConfig(target.ID())
	app := fixture.App(fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))
	builtin := domain.StorageID("builtin:" + string(target.ID()))

	type env struct {
		ctx      *fixture.Context
		settings deploymentsqlite.BackupStorageStore
		files    domain.BackupFiles
		all      map[domain.StorageID]*bucket
		provider *provider
		queue    *jobs
		move     func() error
		store    func(domain.BackupID) error
	}

	arrange := func(t *testing.T) env {
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target), fixture.WithApps(&app))
		settings := deploymentsqlite.NewBackupStorageStore(ctx.DB)
		all := map[domain.StorageID]*bucket{
			one: {objects: map[string]string{}}, two: {objects: map[string]string{}}, builtin: {objects: map[string]string{}},
		}
		remotes := buckets{settings, all}
		files := backupstore.New(options(t.TempDir()), remotes)
		mover := move_backups.NewMover(settings, ctx.BackupsStore, ctx.BackupsStore, files, logger)
		p := &provider{}
		queue := &jobs{}
		handler := move_backups.Handler(settings, settings, ctx.BackupsStore, ctx.TargetsStore, p, remotes, mover, queue, logger)
		store := store_backup.Handler(ctx.BackupsStore, mover, logger)
		return env{ctx, settings, files, all, p, queue, func() error {
			_, err := handler(ctx.Context, move_backups.Command{})
			return err
		}, func(id domain.BackupID) error {
			_, err := store(ctx.Context, store_backup.Command{ID: string(id)})
			return err
		}}
	}

	use := func(t *testing.T, e env, id domain.StorageID, keepLocal bool) {
		s := must.Panic(e.settings.Get(e.ctx.Context))
		switch id {
		case "":
			s.UseDataFolderOnly()
		case builtin:
			s.UseBuiltin(target.ID(), "key", "secret")
			s.BuiltinConfigured(s.Version(), "checkship-storage:7070", false, nil)
		default:
			s.UseExternal(domain.BackupStorageAccess{Endpoint: string(id)[len("external:") : len(id)-len("/backups/")], Bucket: "backups", AccessKey: "key", SecretKey: "secret"})
		}
		s.KeepLocalCopies(keepLocal)
		assert.Nil(t, e.settings.Write(e.ctx.Context, &s))
		assert.Equal(t, id, must.Panic(e.settings.Get(e.ctx.Context)).ID())
	}

	// A finished backup, sent to the storage in use
	backup := func(t *testing.T, e env) domain.Backup {
		b := must.Panic(domain.NewBackup(app, domain.Production, domain.BackupTriggerManual, nil, true, user.ID()))
		f := must.Panic(e.files.Create(e.ctx.Context))
		_, _ = f.Write([]byte("archive"))
		assert.Nil(t, f.Commit(b))
		sum := sha256.Sum256([]byte("archive"))
		b.Succeeded(domain.BackupResult{Size: 7, SHA256: hex.EncodeToString(sum[:])}, domain.BackupCopies{Local: true})
		assert.Nil(t, e.ctx.BackupsStore.Write(e.ctx.Context, &b))
		assert.Nil(t, e.store(b.ID()))
		return must.Panic(e.ctx.BackupsStore.GetByID(e.ctx.Context, b.ID()))
	}

	reload := func(e env, b domain.Backup) domain.Backup {
		return must.Panic(e.ctx.BackupsStore.GetByID(e.ctx.Context, b.ID()))
	}

	t.Run("should move archives to the storage now in use, then forget the one before", func(t *testing.T) {
		e := arrange(t)
		use(t, e, builtin, false)
		b := backup(t, e)
		assert.Equal(t, builtin, b.Storage())
		assert.False(t, b.Local())

		use(t, e, one, false)
		assert.HasLength(t, 1, must.Panic(e.settings.GetFormer(e.ctx.Context)))
		assert.Nil(t, e.move())

		got := reload(e, b)
		assert.Equal(t, one, got.Storage())
		assert.False(t, got.Local())
		assert.Equal(t, "archive", e.all[one].objects[backupstore.Key(b)])
		assert.Equal(t, 0, len(e.all[builtin].objects))
		assert.ArrayEqual(t, []string{string(target.ID())}, []string{string(e.provider.removed[0])})
		assert.HasLength(t, 0, must.Panic(e.settings.GetFormer(e.ctx.Context)))
	})

	t.Run("should lose nothing when the new storage stops half-way, and go on later", func(t *testing.T) {
		e := arrange(t)
		use(t, e, builtin, false)
		b := backup(t, e)
		use(t, e, one, false)
		e.all[one].err = domain.ErrStorageCredentials

		assert.ErrorIs(t, domain.ErrStorageCredentials, e.move()) // The job is tried again

		assert.Equal(t, builtin, ptr(reload(e, b)).Storage())
		assert.Equal(t, 1, len(e.all[builtin].objects))
		assert.HasLength(t, 0, e.provider.removed)
		assert.HasLength(t, 0, e.queue.queued) // Not run by checkship
		assert.Equal(t, "storage_credentials_refused", must.Panic(e.settings.GetProblem(e.ctx.Context, one)).MustGet())

		e.all[one].err = nil
		assert.Nil(t, e.move())
		assert.Equal(t, one, ptr(reload(e, b)).Storage())
		assert.False(t, must.Panic(e.settings.GetProblem(e.ctx.Context, one)).HasValue())
	})

	t.Run("should keep the way to a storage that doesn't answer, and move the others", func(t *testing.T) {
		e := arrange(t)
		use(t, e, one, false)
		lost := backup(t, e)
		use(t, e, builtin, false)
		assert.Nil(t, e.store(lost.ID()))
		use(t, e, one, false)
		stuck := backup(t, e)
		use(t, e, two, false)
		e.all[one].err = errors.New("connection refused")

		assert.Nil(t, e.move())

		assert.Equal(t, two, ptr(reload(e, lost)).Storage())
		assert.Equal(t, one, ptr(reload(e, stuck)).Storage())
		former := must.Panic(e.settings.GetFormer(e.ctx.Context))
		assert.HasLength(t, 1, former)
		assert.Equal(t, one, former[0].ID)
		assert.Equal(t, 1, former[0].Copies)
		assert.True(t, former[0].ErrorCode.HasValue())

		// Its keys are still known, so its backups can still be deleted once it is back
		e.all[one].err = nil
		assert.Nil(t, e.files.Delete(e.ctx.Context, reload(e, stuck)))
		assert.Equal(t, 0, len(e.all[one].objects))
	})

	t.Run("should bring archives back when only the data folder is used", func(t *testing.T) {
		e := arrange(t)
		use(t, e, one, false)
		b := backup(t, e)
		use(t, e, "", false)

		assert.Nil(t, e.move())

		got := reload(e, b)
		assert.True(t, got.Local())
		assert.False(t, got.Stored())
		assert.Equal(t, 0, len(e.all[one].objects))
		rc, _, err := e.files.Open(e.ctx.Context, got)
		assert.Nil(t, err)
		assert.Equal(t, "archive", string(must.Panic(io.ReadAll(rc))))
		assert.Nil(t, rc.Close())
	})

	t.Run("should send what could not be sent before", func(t *testing.T) {
		e := arrange(t)
		use(t, e, one, true)
		e.all[one].err = errors.New("connection refused")
		b := backup(t, e)
		assert.True(t, b.StoreError().HasValue())
		e.all[one].err = nil

		assert.Nil(t, e.move())

		got := reload(e, b)
		assert.True(t, got.Stored())
		assert.True(t, got.Local()) // Asked for
		assert.False(t, got.StoreError().HasValue())
	})

	t.Run("should send an uploaded archive, unless only the data folder is used", func(t *testing.T) {
		for _, c := range []struct {
			storage domain.StorageID
			copies  domain.BackupCopies
			sent    int
		}{
			{one, domain.BackupCopies{Local: true}, 1},
			{"", domain.BackupCopies{Local: true}, 0},
			{one, domain.BackupCopies{Local: true, Stored: true, Storage: one}, 0},
			{one, domain.BackupCopies{Local: true, Err: errors.New("connection refused")}, 0},
		} {
			e := arrange(t)
			use(t, e, c.storage, true)
			b := must.Panic(domain.NewBackup(app, domain.Production, domain.BackupTriggerManual, nil, true, user.ID()))
			b.Succeeded(domain.BackupResult{}, c.copies)
			events := event.Unwrap(&b)
			queue := &jobs{}

			err := store_backup.OnBackupSucceededHandler(e.settings, queue)(e.ctx.Context, events[len(events)-1].(domain.BackupSucceeded))

			assert.Nil(t, err)
			assert.HasLength(t, c.sent, queue.queued)
			for _, job := range queue.queued {
				assert.Equal(t, string(b.ID()), job.ResourceID())
			}
		}
	})

	t.Run("should have the built-in storage set up again when it stops answering", func(t *testing.T) {
		e := arrange(t)
		use(t, e, builtin, true)
		e.all[builtin].err = domain.ErrStorageUnreachable // Its container was removed
		b := backup(t, e)
		assert.True(t, b.StoreError().HasValue())

		assert.ErrorIs(t, domain.ErrStorageUnreachable, e.move())

		assert.HasLength(t, 1, e.queue.queued)
		queued := assert.Is[configure_storage.Command](t, e.queue.queued[0])
		assert.True(t, must.Panic(e.settings.Get(e.ctx.Context)).Version().Equal(queued.Version))
	})

	t.Run("should wait for the built-in storage to be set up", func(t *testing.T) {
		e := arrange(t)
		use(t, e, one, false)
		b := backup(t, e)
		s := must.Panic(e.settings.Get(e.ctx.Context))
		s.UseBuiltin(target.ID(), "key", "secret")
		assert.Nil(t, e.settings.Write(e.ctx.Context, &s))

		assert.Nil(t, e.move())
		assert.Equal(t, one, ptr(reload(e, b)).Storage())
		assert.False(t, ptr(reload(e, b)).StoreError().HasValue())
	})
}

func ptr[T any](v T) *T { return &v }
