package restore_volumes_test

import (
	"archive/tar"
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/backup_volumes"
	"github.com/checkship-deploy/checkship/internal/deployment/app/get_backups"
	"github.com/checkship-deploy/checkship/internal/deployment/app/restore_volumes"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/backupstore"
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
)

type options struct{ dir string }

func (o options) DataDir() string             { return o.dir }
func (o options) BackupHelperImage() string   { return "busybox:1.37" }
func (o options) CheckshipVersion() string    { return "test" }
func (o options) BackupsMaxUploadSize() int64 { return 1 << 20 }

type fakeProvider struct {
	domain.Provider
	backupErr   error
	restored    map[string]string // volume key -> PG_VERSION content restored
	restoreOpts domain.RestoreVolumesOptions
	backups     int
	runs        []domain.RestoreVolumesOptions
	onRestore   []func(domain.RestoreVolumesOptions) (domain.RestoreVolumesResult, error) // In turn, instead of restoring
	onBackup    func(domain.BackupVolumesOptions)
	started     []string
}

func (p *fakeProvider) StartContainers(_ context.Context, _ domain.Target, ids []string) ([]string, error) {
	p.started = append(p.started, ids...)
	return nil, nil
}

func (p *fakeProvider) Volumes(context.Context, domain.Target, domain.AppID, domain.Environment) ([]domain.VolumeInfo, []volumearchive.SkippedMount, error) {
	return []domain.VolumeInfo{{Key: "dbdata"}}, nil, nil
}

func (p *fakeProvider) BackupVolumes(_ context.Context, _ domain.Target, _ domain.AppID, _ domain.Environment, opts domain.BackupVolumesOptions, w io.Writer) (domain.BackupVolumesResult, error) {
	p.backups++
	if p.onBackup != nil {
		p.onBackup(opts)
	}
	if p.backupErr != nil {
		return domain.BackupVolumesResult{}, p.backupErr
	}
	m := opts.Manifest
	m.Volumes = []volumearchive.ManifestVolume{{Key: "dbdata"}}
	aw := must.Panic(volumearchive.NewWriter(w, m))
	var buf bytes.Buffer
	tw := tar.NewWriter(&buf)
	_ = tw.WriteHeader(&tar.Header{Name: "v", Typeflag: tar.TypeDir, Mode: 0o755})
	_ = tw.WriteHeader(&tar.Header{Name: "v/PG_VERSION", Typeflag: tar.TypeReg, Mode: 0o644, Size: 2})
	_, _ = tw.Write([]byte("17"))
	_ = tw.Close()
	_, _ = aw.AddVolume("dbdata", &buf, "v")
	summary, err := aw.Close()
	return domain.BackupVolumesResult{Manifest: m, Summary: summary}, err
}

func (p *fakeProvider) RestoreVolumes(_ context.Context, _ domain.Target, _ domain.AppID, _ domain.Environment, opts domain.RestoreVolumesOptions, r io.Reader) (domain.RestoreVolumesResult, error) {
	p.restoreOpts = opts
	p.runs = append(p.runs, opts)
	if len(p.onRestore) > 0 {
		next := p.onRestore[0]
		p.onRestore = p.onRestore[1:]
		if next != nil {
			return next(opts)
		}
	}
	p.restored = map[string]string{}
	archive, err := volumearchive.Open(r)
	if err != nil {
		return domain.RestoreVolumesResult{}, err
	}
	var keys []string
	err = archive.Volumes(nil, func(key string, _ *volumearchive.RootInfo, content io.Reader) error {
		tr := tar.NewReader(content)
		for {
			hdr, err := tr.Next()
			if errors.Is(err, io.EOF) {
				break
			}
			if err != nil {
				return err
			}
			if hdr.Name == "PG_VERSION" {
				p.restored[key] = string(must.Panic(io.ReadAll(tr)))
			}
		}
		keys = append(keys, key)
		return nil
	})
	return domain.RestoreVolumesResult{Restored: keys, Touched: keys}, err
}

func Test_RestoreVolumes(t *testing.T) {
	logger := must.Panic(log.NewLogger())
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	config := domain.NewEnvironmentConfig(target.ID())
	app := fixture.App(fixture.WithAppName("blog"), fixture.WithAppCreatedBy(user.ID()), fixture.WithEnvironmentConfig(config, config))

	type env struct {
		ctx      *fixture.Context
		provider *fakeProvider
		files    domain.BackupFiles
		dir      string
		backup   domain.Backup
		run      func(domain.Restore) domain.Restore
		again    func(domain.Restore) domain.Restore // The job that comes back
	}

	arrange := func(t *testing.T) env {
		dir := t.TempDir()
		provider := &fakeProvider{}
		backup := must.Panic(domain.NewBackup(app, domain.Production, domain.BackupTriggerManual, nil, true, user.ID()))
		ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target), fixture.WithApps(&app), fixture.WithBackups(&backup))
		files := backupstore.New(options{dir}, nil)
		runner := backup_volumes.NewRunner(ctx.TargetsStore, ctx.BackupsStore, ctx.BackupsStore, provider, files, options{}, logger)

		// A real archive to restore from
		stored, err := runner.Run(ctx.Context, must.Panic(ctx.BackupsStore.GetByID(ctx.Context, backup.ID())))
		assert.Nil(t, err)

		handler := restore_volumes.Handler(ctx.RestoresStore, ctx.RestoresStore, ctx.BackupsStore,
			ctx.AppsStore, ctx.TargetsStore, files, provider, runner, options{}, logger)

		again := func(r domain.Restore) domain.Restore {
			_, err := handler(ctx.Context, restore_volumes.Command{ID: string(r.ID())})
			assert.Nil(t, err)
			return must.Panic(ctx.RestoresStore.GetByID(ctx.Context, r.ID()))
		}

		return env{ctx, provider, files, dir, stored, func(r domain.Restore) domain.Restore {
			assert.Nil(t, ctx.RestoresStore.Write(ctx.Context, &r))
			return again(r)
		}, again}
	}

	t.Run("should back up the destination first, then restore the archive into staging", func(t *testing.T) {
		e := arrange(t)
		restore := must.Panic(domain.NewRestore(e.backup, app, domain.Staging, nil, true, user.ID()))

		got := e.run(restore)

		assert.Equal(t, domain.RestoreStatusSucceeded, got.Status())
		assert.ArrayEqual(t, []string{"dbdata"}, got.Restored())
		assert.Equal(t, "17", e.provider.restored["dbdata"])
		assert.Equal(t, "blog-staging-"+lower(string(app.ID())), e.provider.restoreOpts.ProjectName)
		assert.Equal(t, 2, e.provider.backups) // the backup itself, then the snapshot

		snapshot := must.Panic(e.ctx.BackupsStore.GetByID(e.ctx.Context, got.Snapshot().MustGet()))
		assert.Equal(t, domain.BackupTriggerBeforeRestore, snapshot.Trigger())
		assert.Equal(t, domain.Staging, snapshot.Environment())
		assert.Equal(t, domain.BackupStatusSucceeded, snapshot.Status())
	})

	t.Run("should refuse an archive changed since the backup and touch nothing", func(t *testing.T) {
		e := arrange(t)
		path := filepath.Join(e.dir, "backups", filepath.FromSlash(backupstore.Key(e.backup)))
		data := must.Panic(os.ReadFile(path))
		data[len(data)-1] ^= 0xff
		assert.Nil(t, os.WriteFile(path, data, 0o600))

		got := e.run(must.Panic(domain.NewRestore(e.backup, app, domain.Production, nil, true, user.ID())))

		assert.Equal(t, domain.RestoreStatusFailed, got.Status())
		assert.Equal(t, "checksum_mismatch", got.ErrorCode().MustGet())
		assert.Equal(t, 1, e.provider.backups)
		assert.True(t, e.provider.restored == nil)
	})

	t.Run("should not replace data whose snapshot failed", func(t *testing.T) {
		e := arrange(t)
		e.provider.backupErr = domain.ErrHelperImagePullFailed

		got := e.run(must.Panic(domain.NewRestore(e.backup, app, domain.Production, nil, true, user.ID())))

		assert.Equal(t, domain.RestoreStatusFailed, got.Status())
		assert.Equal(t, "helper_image_pull_failed", got.ErrorCode().MustGet())
		assert.True(t, got.Snapshot().HasValue())
		assert.True(t, e.provider.restored == nil)
	})

	t.Run("should skip the snapshot when asked", func(t *testing.T) {
		e := arrange(t)

		got := e.run(must.Panic(domain.NewRestore(e.backup, app, domain.Production, []string{"dbdata"}, false, user.ID())))

		assert.Equal(t, domain.RestoreStatusSucceeded, got.Status())
		assert.False(t, got.Snapshot().HasValue())
		assert.Equal(t, 1, e.provider.backups)
		assert.ArrayEqual(t, []string{"dbdata"}, e.provider.restoreOpts.Volumes)
	})

	t.Run("should say in the backup whether a restore keeps what it replaces", func(t *testing.T) {
		for _, isAsked := range []bool{true, false} {
			e := arrange(t)
			e.run(must.Panic(domain.NewRestore(e.backup, app, domain.Production, nil, isAsked, user.ID())))

			seen := must.Panic(deploymentsqlite.NewGateway(e.ctx.DB).GetBackupByID(e.ctx.Context, get_backups.ByIDQuery{ID: string(e.backup.ID())}))

			assert.HasLength(t, 1, seen.Restores)
			assert.Equal(t, isAsked, seen.Restores[0].SnapshotFirst)
			assert.Equal(t, isAsked, seen.Restores[0].SnapshotID.HasValue())
		}
	})

	request := func(e env) domain.Restore {
		return must.Panic(domain.NewRestore(e.backup, app, domain.Production, nil, true, user.ID()))
	}

	// Fails once the volume is emptied, like a full disk does
	emptied := func(opts domain.RestoreVolumesOptions) (domain.RestoreVolumesResult, error) {
		if err := opts.OnStop([]string{"db"}); err != nil {
			return domain.RestoreVolumesResult{}, err
		}
		if err := opts.OnStep(domain.RestoreStepReplacing); err != nil {
			return domain.RestoreVolumesResult{}, err
		}
		return domain.RestoreVolumesResult{Touched: []string{"dbdata"}}, domain.ErrTargetDiskFull
	}

	broken := func(domain.RestoreVolumesOptions) (domain.RestoreVolumesResult, error) {
		return domain.RestoreVolumesResult{}, errors.New("connection reset")
	}

	t.Run("should put the safety backup back when it fails with a volume emptied", func(t *testing.T) {
		e := arrange(t)
		e.provider.onRestore = append(e.provider.onRestore, emptied)

		got := e.run(request(e))

		assert.Equal(t, domain.RestoreStatusFailed, got.Status())
		assert.Equal(t, "target_disk_full", got.ErrorCode().MustGet())
		assert.Equal(t, domain.RestoreOutcomePutBack, got.Outcome())
		assert.HasLength(t, 0, got.Restored())
		assert.HasLength(t, 2, e.provider.runs)
		back := e.provider.runs[1]
		assert.True(t, back.Dirty)
		assert.ArrayEqual(t, []string{"dbdata"}, back.Volumes)
		assert.ArrayEqual(t, []string{"db"}, back.Stopped) // Started once the volumes are whole
		assert.Equal(t, "17", e.provider.restored["dbdata"])
	})

	t.Run("should keep the application stopped when nothing can be put back, until a restore works", func(t *testing.T) {
		e := arrange(t)
		e.provider.onRestore = append(e.provider.onRestore, emptied, broken)

		got := e.run(request(e))
		assert.Equal(t, domain.RestoreOutcomeStopped, got.Outcome())
		assert.ArrayEqual(t, []string{"dbdata"}, got.Restored())
		assert.HasLength(t, 0, e.provider.started)

		// The next one knows, doesn't save what is broken, and starts what was stopped
		backups := e.provider.backups
		next := e.run(request(e))
		assert.Equal(t, domain.RestoreStatusSucceeded, next.Status())
		assert.Equal(t, backups, e.provider.backups)
		assert.True(t, e.provider.restoreOpts.Dirty)
		assert.ArrayEqual(t, []string{"db"}, e.provider.restoreOpts.Stopped)
	})

	t.Run("should not forget that when the next restore fails before it touches anything", func(t *testing.T) {
		e := arrange(t)
		e.provider.onRestore = append(e.provider.onRestore, emptied, broken, broken, broken)
		e.run(request(e))

		second := e.run(request(e))
		assert.Equal(t, domain.RestoreOutcomeStopped, second.Outcome())
		assert.ArrayEqual(t, []string{"dbdata"}, second.Restored())
		assert.ArrayEqual(t, []string{"db"}, second.Stopped())

		third := e.run(request(e))
		assert.Equal(t, domain.RestoreStatusSucceeded, third.Status())
		assert.ArrayEqual(t, []string{"db"}, e.provider.restoreOpts.Stopped)
	})

	t.Run("should refuse to start the application on a volume still half replaced", func(t *testing.T) {
		e := arrange(t)
		withoutSnapshot := must.Panic(domain.NewRestore(e.backup, app, domain.Production, nil, false, user.ID()))
		e.provider.onRestore = append(e.provider.onRestore, func(opts domain.RestoreVolumesOptions) (domain.RestoreVolumesResult, error) {
			result, err := emptied(opts)
			result.Touched = []string{"uploads"} // Not in the backup restored next
			return result, err
		})
		e.run(withoutSnapshot)

		got := e.run(request(e))

		assert.Equal(t, "volumes_half_replaced", got.ErrorCode().MustGet())
		assert.Equal(t, domain.RestoreOutcomeStopped, got.Outcome())
		assert.HasLength(t, 1, e.provider.runs)
	})

	t.Run("should start the containers again when nothing was touched", func(t *testing.T) {
		e := arrange(t)
		e.provider.onRestore = append(e.provider.onRestore, func(opts domain.RestoreVolumesOptions) (domain.RestoreVolumesResult, error) {
			assert.Nil(t, opts.OnStop([]string{"db"}))
			return domain.RestoreVolumesResult{}, errors.New("connection reset")
		})

		got := e.run(request(e))

		assert.Equal(t, domain.RestoreOutcome(""), got.Outcome())
		assert.ArrayEqual(t, []string{"db"}, e.provider.started)
		assert.HasLength(t, 1, e.provider.runs)
	})

	t.Run("should keep the good safety backup when it comes back after it was cut off", func(t *testing.T) {
		e := arrange(t)
		restore := request(e)
		// checkship dies while the volumes are replaced
		e.provider.onRestore = append(e.provider.onRestore, func(opts domain.RestoreVolumesOptions) (domain.RestoreVolumesResult, error) {
			_, _ = emptied(opts)
			panic("killed")
		})
		func() {
			defer func() { _ = recover() }()
			e.run(restore)
		}()
		cut := must.Panic(e.ctx.RestoresStore.GetByID(e.ctx.Context, restore.ID()))
		assert.Equal(t, domain.RestoreStatusRunning, cut.Status())
		assert.Equal(t, domain.RestoreOutcomeStopped, cut.Outcome())
		snapshot := cut.Snapshot().MustGet()
		backups := e.provider.backups

		got := e.again(restore)

		assert.Equal(t, domain.RestoreStatusSucceeded, got.Status())
		assert.Equal(t, snapshot, got.Snapshot().MustGet())
		assert.Equal(t, backups, e.provider.backups) // The half-replaced volumes were not saved over it
		assert.True(t, e.provider.restoreOpts.Dirty)
		assert.ArrayEqual(t, []string{"db"}, e.provider.restoreOpts.Stopped)
	})

	t.Run("should finish a safety backup that was cut off, with the containers it stopped", func(t *testing.T) {
		e := arrange(t)
		restore := request(e)
		e.provider.onBackup = func(opts domain.BackupVolumesOptions) {
			assert.Nil(t, opts.OnStop([]string{"db"}))
			panic("killed")
		}
		func() {
			defer func() { _ = recover() }()
			e.run(restore)
		}()
		snapshot := must.Panic(e.ctx.RestoresStore.GetByID(e.ctx.Context, restore.ID()))
		snapshotID := snapshot.Snapshot().MustGet()
		var stopped []string
		e.provider.onBackup = func(opts domain.BackupVolumesOptions) { stopped = opts.Stopped }

		got := e.again(restore)

		assert.Equal(t, domain.RestoreStatusSucceeded, got.Status())
		assert.Equal(t, snapshotID, got.Snapshot().MustGet())
		assert.ArrayEqual(t, []string{"db"}, stopped)
	})
}

func lower(s string) string { return string(bytes.ToLower([]byte(s))) }
