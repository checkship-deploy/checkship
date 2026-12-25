package docker_test

import (
	"archive/tar"
	"bytes"
	"context"
	"errors"
	"io"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/provider/docker"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
	"github.com/docker/cli/cli/command"
	"github.com/docker/compose/v2/pkg/api"
	dockertypes "github.com/docker/docker/api/types"
	"github.com/docker/docker/api/types/container"
	"github.com/docker/docker/api/types/image"
	"github.com/docker/docker/api/types/mount"
	"github.com/docker/docker/api/types/network"
	"github.com/docker/docker/api/types/volume"
	"github.com/docker/docker/client"
	"github.com/docker/docker/errdefs"
	ocispec "github.com/opencontainers/image-spec/specs-go/v1"
)

func Test_Volumes(t *testing.T) {
	logger := must.Panic(log.NewLogger())
	target := fixture.Target(fixture.WithProviderConfig(docker.Data{}))

	arrange := func(t *testing.T, fake *volumesAPI) docker.Docker {
		cli := &volumesCli{api: fake}
		return docker.New(logger, docker.WithTestConfig(cli, cli, filepath.Join(t.TempDir(), "config")), docker.WithStartWatch(20*time.Millisecond))
	}

	labels := func(env domain.Environment, key string) map[string]string {
		l := map[string]string{
			docker.AppLabel:         "app",
			docker.TargetLabel:      string(target.ID()),
			docker.EnvironmentLabel: string(env),
		}
		if key != "" {
			l[api.VolumeLabel] = key
			l[api.ProjectLabel] = "blog-" + string(env) + "-app"
		}
		return l
	}

	// blog production: db mounts dbdata, app mounts uploads + a bind mount and an anonymous volume.
	seed := func() *volumesAPI {
		fake := newVolumesAPI()
		fake.addVolume("blog-production-app_dbdata", labels(domain.Production, "dbdata"), map[string]string{"PG_VERSION": "17", "base/1": "rows"})
		fake.addVolume("blog-production-app_uploads", labels(domain.Production, "uploads"), map[string]string{"a.png": "png"})
		fake.addVolume("blog-staging-app_dbdata", labels(domain.Staging, "dbdata"), map[string]string{"PG_VERSION": "16", "old": "stale"})
		fake.addContainer("db", "db", labels(domain.Production, ""), "running",
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: "blog-production-app_dbdata", Destination: "/var/lib/postgresql/data"})
		fake.addContainer("app", "app", labels(domain.Production, ""), "running",
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: "blog-production-app_uploads", Destination: "/uploads"},
			dockertypes.MountPoint{Type: mount.TypeBind, Source: "/srv/cache", Destination: "/cache"},
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: strings.Repeat("ab", 32), Destination: "/tmp/data"})
		fake.addContainer("worker", "worker", labels(domain.Production, ""), "exited",
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: "blog-production-app_uploads", Destination: "/uploads"})
		fake.addContainer("stg-db", "db", labels(domain.Staging, ""), "running",
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: "blog-staging-app_dbdata", Destination: "/var/lib/postgresql/data"})
		return fake
	}

	backup := func(t *testing.T, provider docker.Docker, opts domain.BackupVolumesOptions) ([]byte, domain.BackupVolumesResult) {
		var buf bytes.Buffer
		opts.Manifest = volumearchive.Manifest{AppID: "app", AppName: "blog", Environment: "production"}
		result, err := provider.BackupVolumes(context.Background(), target, "app", domain.Production, opts, &buf)
		assert.Nil(t, err)
		return buf.Bytes(), result
	}

	t.Run("should list named volumes with their services and the mounts that are not backed up", func(t *testing.T) {
		provider := arrange(t, seed())

		volumes, skipped, err := provider.Volumes(context.Background(), target, "app", domain.Production)

		assert.Nil(t, err)
		assert.DeepEqual(t, []domain.VolumeInfo{
			{Key: "dbdata", DockerName: "blog-production-app_dbdata", Driver: "local", Services: []string{"db"}},
			{Key: "uploads", DockerName: "blog-production-app_uploads", Driver: "local", Services: []string{"app", "worker"}},
		}, volumes)
		assert.DeepEqual(t, []volumearchive.SkippedMount{
			{Service: "app", Kind: "bind", Source: "/srv/cache", Target: "/cache"},
			{Service: "app", Kind: "anonymous", Target: "/tmp/data"},
		}, skipped)
	})

	t.Run("should stop running containers, copy every volume and start them again", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)

		data, result := backup(t, provider, domain.BackupVolumesOptions{StopContainers: true})

		assert.ArrayEqual(t, []string{"stop app", "stop db", "start app", "start db"}, fake.lifecycle())
		assert.Equal(t, 0, fake.helperCount())
		assert.Equal(t, 2, len(result.Summary.Volumes))
		assert.Equal(t, int64(len(data)), result.Summary.Size)
		assert.HasLength(t, 2, result.Manifest.Skipped)

		r := must.Panic(volumearchive.Open(bytes.NewReader(data)))
		files := map[string]map[string]string{}
		assert.Nil(t, r.Volumes(nil, func(key string, _ *volumearchive.RootInfo, content io.Reader) error {
			files[key] = untar(t, content)
			return nil
		}))
		assert.DeepEqual(t, map[string]string{"PG_VERSION": "17", "base/1": "rows"}, files["dbdata"])
		assert.DeepEqual(t, map[string]string{"a.png": "png"}, files["uploads"])
	})

	t.Run("should keep containers running when asked and copy only the selected volumes", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)

		_, result := backup(t, provider, domain.BackupVolumesOptions{Volumes: []string{"uploads"}})

		assert.HasLength(t, 0, fake.lifecycle())
		assert.HasLength(t, 1, result.Manifest.Volumes)
		assert.Equal(t, "uploads", result.Manifest.Volumes[0].Key)
	})

	t.Run("should pull the helper image when the target does not have it", func(t *testing.T) {
		fake := seed()
		fake.images = map[string]bool{}
		provider := arrange(t, fake)

		backup(t, provider, domain.BackupVolumesOptions{})

		assert.ArrayEqual(t, []string{docker.DefaultHelperImage}, fake.pulled)
	})

	t.Run("should start the containers again and remove the helper when a copy fails", func(t *testing.T) {
		fake := seed()
		fake.copyErr = errors.New("connection reset")
		provider := arrange(t, fake)

		_, err := provider.BackupVolumes(context.Background(), target, "app", domain.Production, domain.BackupVolumesOptions{StopContainers: true}, io.Discard)

		assert.ErrorIs(t, domain.ErrVolumeCopyFailed, err)
		assert.ArrayEqual(t, []string{"stop app", "stop db", "start app", "start db"}, fake.lifecycle())
		assert.Equal(t, 0, fake.helperCount())
	})

	t.Run("should refuse unknown volumes and environments without volumes", func(t *testing.T) {
		provider := arrange(t, seed())

		_, err := provider.BackupVolumes(context.Background(), target, "app", domain.Production, domain.BackupVolumesOptions{Volumes: []string{"nope"}}, io.Discard)
		assert.ErrorIs(t, domain.ErrVolumeNotFound, err)

		_, err = provider.BackupVolumes(context.Background(), target, "other", domain.Production, domain.BackupVolumesOptions{}, io.Discard)
		assert.ErrorIs(t, domain.ErrNoVolumes, err)
	})

	t.Run("should restore into another environment, replacing declared volumes only", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data, _ := backup(t, provider, domain.BackupVolumesOptions{})
		fake.resetLifecycle()

		restored, err := provider.RestoreVolumes(context.Background(), target, "app", domain.Staging, domain.RestoreVolumesOptions{ProjectName: "blog-staging-app"}, bytes.NewReader(data))

		assert.Nil(t, err)
		assert.ArrayEqual(t, []string{"dbdata"}, restored.Restored)
		assert.DeepEqual(t, map[string]string{"PG_VERSION": "17", "base/1": "rows"}, fake.files("blog-staging-app_dbdata"))
		assert.ArrayEqual(t, []string{"stop stg-db", "start stg-db"}, fake.lifecycle())
		assert.Equal(t, 0, fake.helperCount())
		assert.False(t, fake.hasVolume("blog-staging-app_uploads"))
	})

	t.Run("should create an explicitly chosen volume the way compose would", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data, _ := backup(t, provider, domain.BackupVolumesOptions{})

		restored, err := provider.RestoreVolumes(context.Background(), target, "app", domain.Staging, domain.RestoreVolumesOptions{
			ProjectName: "blog-staging-app",
			Volumes:     []string{"uploads"},
		}, bytes.NewReader(data))

		assert.Nil(t, err)
		assert.ArrayEqual(t, []string{"uploads"}, restored.Restored)
		assert.DeepEqual(t, map[string]string{"a.png": "png"}, fake.files("blog-staging-app_uploads"))
		l := fake.volumeLabels("blog-staging-app_uploads")
		assert.Equal(t, "blog-staging-app", l[api.ProjectLabel])
		assert.Equal(t, "uploads", l[api.VolumeLabel])
		assert.Equal(t, "staging", l[docker.EnvironmentLabel])
		assert.Equal(t, "PG_VERSION=16,old=stale", flatten(fake.files("blog-staging-app_dbdata")))
	})

	t.Run("should refuse a restore of a volume the archive does not have", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data, _ := backup(t, provider, domain.BackupVolumesOptions{Volumes: []string{"uploads"}})

		_, err := provider.RestoreVolumes(context.Background(), target, "app", domain.Staging, domain.RestoreVolumesOptions{Volumes: []string{"dbdata"}}, bytes.NewReader(data))

		assert.ErrorIs(t, domain.ErrVolumeNotFound, err)
		assert.HasLength(t, 0, fake.lifecycle())
	})
}

// What happens when something goes wrong half-way.
func Test_VolumesInterrupted(t *testing.T) {
	logger := must.Panic(log.NewLogger())
	target := fixture.Target(fixture.WithProviderConfig(docker.Data{}))
	ctx := context.Background()

	arrange := func(t *testing.T, fake *volumesAPI) docker.Docker {
		cli := &volumesCli{api: fake}
		return docker.New(logger, docker.WithTestConfig(cli, cli, filepath.Join(t.TempDir(), "config")), docker.WithStartWatch(20*time.Millisecond))
	}

	labels := func(app string, env domain.Environment, extra ...string) map[string]string {
		l := map[string]string{docker.AppLabel: app, docker.TargetLabel: string(target.ID()), docker.EnvironmentLabel: string(env)}
		for i := 0; i+1 < len(extra); i += 2 {
			l[extra[i]] = extra[i+1]
		}
		return l
	}

	// web needs db, listed first so the order can't be right by chance
	seed := func() *volumesAPI {
		fake := newVolumesAPI()
		project := "blog-production-app"
		fake.addVolume(project+"_dbdata", labels("app", domain.Production, api.VolumeLabel, "dbdata", api.ProjectLabel, project), map[string]string{"rows": "new"})
		fake.addVolume(project+"_uploads", labels("app", domain.Production, api.VolumeLabel, "uploads", api.ProjectLabel, project), map[string]string{"a.png": "new"})
		fake.addContainer("web", "web", labels("app", domain.Production, api.ProjectLabel, project, api.DependenciesLabel, "db:service_healthy:false"), "running",
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: project + "_uploads"})
		fake.addContainer("db", "db", labels("app", domain.Production, api.ProjectLabel, project), "running",
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: project + "_dbdata"})
		return fake
	}

	archiveOf := func(t *testing.T, provider docker.Docker) []byte {
		var buf bytes.Buffer
		_, err := provider.BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{}, &buf)
		assert.Nil(t, err)
		return buf.Bytes()
	}

	restore := func(provider docker.Docker, data []byte, opts domain.RestoreVolumesOptions) (domain.RestoreVolumesResult, error) {
		opts.ProjectName = "blog-production-app"
		return provider.RestoreVolumes(ctx, target, "app", domain.Production, opts, bytes.NewReader(data))
	}

	t.Run("should record the containers before the first one stops, and stop what depends on others first", func(t *testing.T) {
		fake := seed()
		var recorded [][]string
		_, err := arrange(t, fake).BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{
			StopContainers: true,
			Interruptible: domain.Interruptible{OnStop: func(ids []string) error {
				if len(recorded) == 0 {
					assert.HasLength(t, 0, fake.events)
				}
				recorded = append(recorded, ids)
				return nil
			}},
		}, io.Discard)

		assert.Nil(t, err)
		assert.HasLength(t, 2, recorded)
		assert.ArrayEqual(t, []string{"web", "db"}, recorded[0])
		assert.HasLength(t, 0, recorded[1]) // They run again
		assert.Equal(t, "stop web,stop db,start db,start web", strings.Join(fake.events, ","))
	})

	t.Run("should not stop anything when it can't be recorded", func(t *testing.T) {
		fake := seed()
		_, err := arrange(t, fake).BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{
			StopContainers: true,
			Interruptible:  domain.Interruptible{OnStop: func([]string) error { return errors.New("database is locked") }},
		}, io.Discard)

		assert.NotNil(t, err)
		assert.False(t, slices.Contains(fake.events, "stop web"))
	})

	t.Run("should start what a cut-off run stopped, and remove the helper it left", func(t *testing.T) {
		fake := seed()
		fake.appContainer("db").summary.State = "exited"
		fake.appContainer("web").summary.State = "exited"
		fake.addContainer("left", "", map[string]string{docker.HelperLabel: "true", docker.HelperOwnerLabel: "backup1"}, "created")
		fake.addContainer("other", "", map[string]string{docker.HelperLabel: "true", docker.HelperOwnerLabel: "backup2"}, "running")

		_, err := arrange(t, fake).BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{
			StopContainers: true,
			Interruptible:  domain.Interruptible{Owner: "backup1", Stopped: []string{"web", "db", "removed-since"}},
		}, io.Discard)

		assert.Nil(t, err)
		assert.Equal(t, "start db,start web", strings.Join(fake.events, ","))
		assert.True(t, fake.appContainer("left") == nil)
		assert.True(t, fake.appContainer("other") != nil)
	})

	t.Run("should keep a complete archive when a container doesn't start again, and say which", func(t *testing.T) {
		fake := seed()
		fake.startErr = map[string]error{"web": errors.New("port is already allocated")}

		result, err := arrange(t, fake).BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{StopContainers: true}, io.Discard)

		assert.Nil(t, err)
		assert.HasLength(t, 2, result.Summary.Volumes)
		assert.ArrayEqual(t, []string{"web"}, result.NotRunning)
	})

	t.Run("should leave containers stopped before their volumes are removed, only if the copy worked", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)

		fake.copyErr = errors.New("connection reset")
		_, err := provider.BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{StopContainers: true, LeaveStopped: true}, io.Discard)
		assert.ErrorIs(t, domain.ErrVolumeCopyFailed, err)
		assert.Equal(t, "running", fake.appContainer("db").summary.State)

		fake.copyErr = nil
		_, err = provider.BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{StopContainers: true, LeaveStopped: true}, io.Discard)
		assert.Nil(t, err)
		assert.Equal(t, "exited", fake.appContainer("db").summary.State)
	})

	t.Run("should touch nothing when the volumes don't fit", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data := archiveOf(t, provider)
		delete(fake.volumes, "blog-production-app_uploads")
		fake.roomCode = 3

		result, err := restore(provider, data, domain.RestoreVolumesOptions{
			Volumes: []string{"dbdata", "uploads"},
			Sizes:   map[string]int64{"dbdata": 1 << 40, "uploads": 1},
		})

		assert.ErrorIs(t, domain.ErrTargetDiskFull, err)
		assert.HasLength(t, 0, result.Touched)
		assert.HasLength(t, 0, fake.events)
		assert.Equal(t, "rows=new", flatten(fake.files("blog-production-app_dbdata")))
		assert.False(t, fake.hasVolume("blog-production-app_uploads")) // Created for the check, removed again
	})

	t.Run("should go on when the room can't be checked", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data := archiveOf(t, provider)
		fake.roomCode = 127

		_, err := restore(provider, data, domain.RestoreVolumesOptions{Sizes: map[string]int64{"dbdata": 1}})

		assert.Nil(t, err)
	})

	t.Run("should leave the application stopped once a volume is emptied and the copy fails", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data := archiveOf(t, provider)
		fake.copyInErr = errors.New("write /v/rows: no space left on device")
		var recorded [][]string

		result, err := restore(provider, data, domain.RestoreVolumesOptions{
			Interruptible: domain.Interruptible{OnStop: func(ids []string) error { recorded = append(recorded, ids); return nil }},
		})

		assert.ErrorIs(t, domain.ErrTargetDiskFull, err)
		assert.ArrayEqual(t, []string{"dbdata"}, result.Touched)
		assert.Equal(t, "exited", fake.appContainer("db").summary.State)
		assert.Equal(t, "exited", fake.appContainer("web").summary.State)
		assert.HasLength(t, 1, recorded) // Still recorded as stopped
	})

	t.Run("should start the application again when it fails before any volume is touched", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data := archiveOf(t, provider)

		_, err := restore(provider, data, domain.RestoreVolumesOptions{OnStep: func(step domain.RestoreStep) error {
			if step == domain.RestoreStepReplacing {
				return errors.New("database is locked")
			}
			return nil
		}})

		assert.NotNil(t, err)
		assert.Equal(t, "stop web,stop db,start db,start web", strings.Join(fake.events, ","))
		assert.Equal(t, "rows=new", flatten(fake.files("blog-production-app_dbdata")))
	})

	t.Run("should keep it stopped when an earlier run may have emptied volumes", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data := archiveOf(t, provider)

		_, err := restore(provider, data, domain.RestoreVolumesOptions{Dirty: true, OnStep: func(step domain.RestoreStep) error {
			if step == domain.RestoreStepReplacing {
				return errors.New("database is locked")
			}
			return nil
		}})

		assert.NotNil(t, err)
		assert.Equal(t, "exited", fake.appContainer("db").summary.State)
	})

	t.Run("should say which services don't stay up with the restored data", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data := archiveOf(t, provider)
		fake.crashes = map[string]bool{"db": true}

		result, err := restore(provider, data, domain.RestoreVolumesOptions{})

		assert.Nil(t, err)
		assert.ArrayEqual(t, []string{"db"}, result.NotRunning)
	})

	t.Run("should refuse a volume that belongs to another environment or to something else", func(t *testing.T) {
		fake := seed()
		provider := arrange(t, fake)
		data := archiveOf(t, provider)

		// "name: shared" in the compose file: both environments mount the same one, production owns it
		fake.addVolume("shared", labels("app", domain.Production, api.VolumeLabel, "dbdata"), map[string]string{"rows": "production"})
		fake.addContainer("staging-db", "db", labels("app", domain.Staging), "running", dockertypes.MountPoint{Type: mount.TypeVolume, Name: "shared"})
		_, err := provider.RestoreVolumes(ctx, target, "app", domain.Staging, domain.RestoreVolumesOptions{ProjectName: "blog-staging-app", Volumes: []string{"dbdata"}}, bytes.NewReader(data))
		assert.ErrorIs(t, domain.ErrVolumeShared, err)
		assert.HasLength(t, 0, fake.events)

		fake.addVolume("blog-staging-app_uploads", nil, map[string]string{"mine": "yes"})
		_, err = provider.RestoreVolumes(ctx, target, "app", domain.Staging, domain.RestoreVolumesOptions{ProjectName: "blog-staging-app", Volumes: []string{"uploads"}}, bytes.NewReader(data))
		assert.ErrorIs(t, domain.ErrVolumeShared, err)
		assert.Equal(t, "mine=yes", flatten(fake.files("blog-staging-app_uploads")))
	})

	t.Run("should also stop another environment that writes in the same volume", func(t *testing.T) {
		fake := seed()
		fake.addContainer("staging-db", "db", labels("app", domain.Staging), "running",
			dockertypes.MountPoint{Type: mount.TypeVolume, Name: "blog-production-app_dbdata"})

		_, err := arrange(t, fake).BackupVolumes(ctx, target, "app", domain.Production, domain.BackupVolumesOptions{StopContainers: true}, io.Discard)

		assert.Nil(t, err)
		assert.True(t, slices.Contains(fake.events, "stop staging-db"))
		assert.True(t, slices.Contains(fake.events, "start staging-db"))
	})

	t.Run("should run its helper as root with few rights, whatever the image says, and keep owners", func(t *testing.T) {
		fake := seed()
		fake.images["registry.example.com/helper:1"] = true
		provider := arrange(t, fake)
		data := archiveOf(t, provider)

		_, err := restore(provider, data, domain.RestoreVolumesOptions{HelperImage: "registry.example.com/helper:1", Interruptible: domain.Interruptible{Owner: "restore1"}})

		assert.Nil(t, err)
		assert.True(t, len(fake.copyIn) > 0)
		for _, o := range fake.copyIn {
			assert.False(t, o.CopyUIDGID)
		}
		for _, h := range fake.created {
			assert.Equal(t, "0:0", h.config.User)
			assert.Equal(t, "sh", h.config.Entrypoint[0])
			assert.ArrayEqual(t, []string{"ALL"}, h.host.CapDrop)
			assert.ArrayEqual(t, []string{"no-new-privileges"}, h.host.SecurityOpt)
			assert.True(t, h.host.Mounts[0].VolumeOptions.NoCopy)
		}
		assert.Equal(t, "restore1", fake.created[len(fake.created)-1].config.Labels[docker.HelperOwnerLabel])
	})

	t.Run("should start containers left stopped, ignoring the ones removed since", func(t *testing.T) {
		fake := seed()
		fake.appContainer("db").summary.State = "exited"

		failed, err := arrange(t, fake).StartContainers(ctx, target, []string{"db", "gone"})

		assert.Nil(t, err)
		assert.HasLength(t, 0, failed)
		assert.Equal(t, "running", fake.appContainer("db").summary.State)
	})
}

func untar(t testing.TB, r io.Reader) map[string]string {
	t.Helper()
	files := map[string]string{}
	tr := tar.NewReader(r)
	for {
		hdr, err := tr.Next()
		if errors.Is(err, io.EOF) {
			return files
		}
		if err != nil {
			t.Fatal(err)
		}
		if hdr.Typeflag == tar.TypeReg {
			files[hdr.Name] = string(must.Panic(io.ReadAll(tr)))
		}
	}
}

func flatten(files map[string]string) string {
	parts := make([]string, 0, len(files))
	for k, v := range files {
		parts = append(parts, k+"="+v)
	}
	sort.Strings(parts)
	return strings.Join(parts, ",")
}

type (
	volumesCli struct {
		command.Cli
		api.Service
		api *volumesAPI
	}

	fakeVolume struct {
		labels map[string]string
		files  map[string]string
	}

	fakeAppContainer struct {
		summary dockertypes.Container
	}

	fakeHelper struct {
		volume string
		cmd    []string
		config *container.Config
		host   *container.HostConfig
	}

	volumesAPI struct {
		client.APIClient

		mu         sync.Mutex
		volumes    map[string]*fakeVolume
		containers []*fakeAppContainer
		helpers    map[string]*fakeHelper
		images     map[string]bool
		pulled     []string
		events     []string
		copyErr    error
		copyInErr  error // Of the copy into a volume, which is emptied by then
		copyIn     []container.CopyToContainerOptions
		created    []*fakeHelper
		roomCode   int64 // Exit code of the helper that checks the room left
		stopErr    error
		startErr   map[string]error
		crashes    map[string]bool // Containers that stop with an error once started
		seq        int
	}
)

func (c *volumesCli) Client() client.APIClient { return c.api }

func newVolumesAPI() *volumesAPI {
	return &volumesAPI{
		volumes: map[string]*fakeVolume{},
		helpers: map[string]*fakeHelper{},
		images:  map[string]bool{docker.DefaultHelperImage: true},
	}
}

func (a *volumesAPI) addVolume(name string, labels map[string]string, files map[string]string) {
	a.volumes[name] = &fakeVolume{labels: labels, files: files}
}

func (a *volumesAPI) addContainer(id, service string, labels map[string]string, state string, mounts ...dockertypes.MountPoint) {
	l := map[string]string{api.ServiceLabel: service}
	for k, v := range labels {
		l[k] = v
	}
	a.containers = append(a.containers, &fakeAppContainer{summary: dockertypes.Container{ID: id, Labels: l, State: state, Mounts: mounts}})
}

func (a *volumesAPI) lifecycle() []string {
	a.mu.Lock()
	defer a.mu.Unlock()
	out := append([]string(nil), a.events...)
	sort.SliceStable(out, func(i, j int) bool {
		// stops come before starts, each sorted by container
		si, sj := strings.HasPrefix(out[i], "stop"), strings.HasPrefix(out[j], "stop")
		if si != sj {
			return si
		}
		return out[i] < out[j]
	})
	return out
}

func (a *volumesAPI) resetLifecycle() { a.mu.Lock(); a.events = nil; a.mu.Unlock() }

func (a *volumesAPI) helperCount() int { a.mu.Lock(); defer a.mu.Unlock(); return len(a.helpers) }

func (a *volumesAPI) files(name string) map[string]string { return a.volumes[name].files }

func (a *volumesAPI) hasVolume(name string) bool { _, ok := a.volumes[name]; return ok }

func (a *volumesAPI) volumeLabels(name string) map[string]string { return a.volumes[name].labels }

func (a *volumesAPI) Close() error { return nil }

func matches(labels map[string]string, wanted []string) bool {
	for _, w := range wanted {
		k, v, _ := strings.Cut(w, "=")
		if labels[k] != v {
			return false
		}
	}
	return true
}

func (a *volumesAPI) VolumeList(_ context.Context, options volume.ListOptions) (volume.ListResponse, error) {
	var out volume.ListResponse
	for name, v := range a.volumes {
		if matches(v.labels, options.Filters.Get("label")) {
			out.Volumes = append(out.Volumes, &volume.Volume{Name: name, Driver: "local", Labels: v.labels})
		}
	}
	return out, nil
}

func (a *volumesAPI) VolumeCreate(_ context.Context, options volume.CreateOptions) (volume.Volume, error) {
	a.volumes[options.Name] = &fakeVolume{labels: options.Labels, files: map[string]string{}}
	return volume.Volume{Name: options.Name, Driver: options.Driver}, nil
}

func (a *volumesAPI) ContainerList(_ context.Context, options container.ListOptions) ([]dockertypes.Container, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	status := options.Filters.Get("status")
	var out []dockertypes.Container
	for _, c := range a.containers {
		if !matches(c.summary.Labels, options.Filters.Get("label")) {
			continue
		}
		if len(status) > 0 && !slices.Contains(status, c.summary.State) {
			continue
		}
		if volumes := options.Filters.Get("volume"); len(volumes) > 0 && !slices.ContainsFunc(c.summary.Mounts, func(m dockertypes.MountPoint) bool { return slices.Contains(volumes, m.Name) }) {
			continue
		}
		out = append(out, c.summary)
	}
	return out, nil
}

func (a *volumesAPI) ImageInspectWithRaw(_ context.Context, ref string) (dockertypes.ImageInspect, []byte, error) {
	if a.images[ref] {
		return dockertypes.ImageInspect{ID: ref}, nil, nil
	}
	return dockertypes.ImageInspect{}, nil, errdefs.NotFound(errors.New("no such image"))
}

func (a *volumesAPI) ImagePull(_ context.Context, ref string, _ image.PullOptions) (io.ReadCloser, error) {
	a.pulled = append(a.pulled, ref)
	a.images[ref] = true
	return io.NopCloser(strings.NewReader(`{"status":"done"}`)), nil
}

func (a *volumesAPI) appContainer(id string) *fakeAppContainer {
	for _, c := range a.containers {
		if c.summary.ID == id {
			return c
		}
	}
	return nil
}

func (a *volumesAPI) ContainerStop(_ context.Context, id string, _ container.StopOptions) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.stopErr != nil {
		return a.stopErr
	}
	a.appContainer(id).summary.State = "exited"
	a.events = append(a.events, "stop "+id)
	return nil
}

func (a *volumesAPI) ContainerStart(_ context.Context, id string, _ container.StartOptions) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if h, ok := a.helpers[id]; ok {
		if strings.Contains(strings.Join(h.cmd, " "), "-delete") {
			a.volumes[h.volume].files = map[string]string{}
		}
		return nil
	}
	if err := a.startErr[id]; err != nil {
		return err
	}
	a.appContainer(id).summary.State = "running"
	if a.crashes[id] {
		a.appContainer(id).summary.State = "crashed"
	}
	a.events = append(a.events, "start "+id)
	return nil
}

func (a *volumesAPI) ContainerInspect(_ context.Context, id string) (dockertypes.ContainerJSON, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	c := a.appContainer(id)
	state := &dockertypes.ContainerState{Running: c.summary.State == "running"}
	if c.summary.State == "crashed" {
		state.ExitCode = 1
	}
	return dockertypes.ContainerJSON{
		ContainerJSONBase: &dockertypes.ContainerJSONBase{ID: id, State: state},
		Config:            &container.Config{Labels: c.summary.Labels},
	}, nil
}

func (a *volumesAPI) VolumeInspect(_ context.Context, name string) (volume.Volume, error) {
	if v, ok := a.volumes[name]; ok {
		return volume.Volume{Name: name, Labels: v.labels}, nil
	}
	return volume.Volume{}, errdefs.NotFound(errors.New("no such volume"))
}

func (a *volumesAPI) VolumeRemove(_ context.Context, name string, _ bool) error {
	delete(a.volumes, name)
	return nil
}

func (a *volumesAPI) ContainerWait(_ context.Context, id string, _ container.WaitCondition) (<-chan container.WaitResponse, <-chan error) {
	res := make(chan container.WaitResponse, 1)
	var code int64
	if strings.Contains(strings.Join(a.helpers[id].cmd, " "), "df -Pk") {
		code = a.roomCode
	}
	res <- container.WaitResponse{StatusCode: code}
	return res, make(chan error)
}

func (a *volumesAPI) ContainerCreate(_ context.Context, config *container.Config, host *container.HostConfig, _ *network.NetworkingConfig, _ *ocispec.Platform, name string) (container.CreateResponse, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.images[config.Image] {
		return container.CreateResponse{}, errdefs.NotFound(errors.New("no such image"))
	}
	if config.Labels[docker.HelperLabel] != "true" || host.NetworkMode != "none" {
		return container.CreateResponse{}, errors.New("helpers must be labelled and offline")
	}
	a.seq++
	id := name
	a.helpers[id] = &fakeHelper{volume: host.Mounts[0].Source, cmd: config.Entrypoint, config: config, host: host}
	a.created = append(a.created, a.helpers[id])
	return container.CreateResponse{ID: id}, nil
}

func (a *volumesAPI) ContainerRemove(_ context.Context, id string, _ container.RemoveOptions) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.containers = slices.DeleteFunc(a.containers, func(c *fakeAppContainer) bool { return c.summary.ID == id })
	delete(a.helpers, id)
	return nil
}

func (a *volumesAPI) CopyFromContainer(_ context.Context, id, path string) (io.ReadCloser, container.PathStat, error) {
	if a.copyErr != nil {
		return nil, container.PathStat{}, a.copyErr
	}
	h := a.helpers[id]
	var buf bytes.Buffer
	tw := tar.NewWriter(&buf)
	_ = tw.WriteHeader(&tar.Header{Name: "v", Typeflag: tar.TypeDir, Mode: 0o755})
	names := make([]string, 0)
	for n := range a.volumes[h.volume].files {
		names = append(names, n)
	}
	sort.Strings(names)
	for _, n := range names {
		body := a.volumes[h.volume].files[n]
		_ = tw.WriteHeader(&tar.Header{Name: "v/" + n, Typeflag: tar.TypeReg, Mode: 0o644, Size: int64(len(body))})
		_, _ = tw.Write([]byte(body))
	}
	_ = tw.Close()
	return io.NopCloser(&buf), container.PathStat{Name: "v"}, nil
}

func (a *volumesAPI) CopyToContainer(_ context.Context, id, path string, content io.Reader, options container.CopyToContainerOptions) error {
	h := a.helpers[id]
	a.copyIn = append(a.copyIn, options)
	if a.copyInErr != nil {
		return a.copyInErr
	}
	files := map[string]string{}
	tr := tar.NewReader(content)
	for {
		hdr, err := tr.Next()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return err
		}
		if hdr.Typeflag == tar.TypeReg {
			files[hdr.Name] = string(must.Panic(io.ReadAll(tr)))
		}
	}
	for k, v := range files {
		a.volumes[h.volume].files[k] = v
	}
	return nil
}
