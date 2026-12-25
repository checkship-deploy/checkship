package docker

import (
	"context"
	"errors"
	"io"
	"regexp"
	"slices"
	"sort"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
	"github.com/docker/compose/v2/pkg/api"
	"github.com/docker/docker/api/types"
	"github.com/docker/docker/api/types/container"
	"github.com/docker/docker/api/types/filters"
	"github.com/docker/docker/api/types/image"
	"github.com/docker/docker/api/types/mount"
	"github.com/docker/docker/api/types/volume"
	"github.com/docker/docker/errdefs"
)

const (
	DefaultHelperImage = "busybox:1.37"
	cleanupTimeout     = 2 * time.Minute
)

var anonymousVolumeName = regexp.MustCompile(`^[a-f0-9]{64}$`)

func (d *docker) Volumes(
	ctx context.Context,
	target domain.Target,
	app domain.AppID,
	env domain.Environment,
) ([]domain.VolumeInfo, []volumearchive.SkippedMount, error) {
	client, err := d.connect(ctx, nil, target)

	if err != nil {
		return nil, nil, err
	}

	defer client.Close()

	return client.appVolumes(ctx, appFilters(app, target, env))
}

func (d *docker) BackupVolumes(
	ctx context.Context,
	target domain.Target,
	app domain.AppID,
	env domain.Environment,
	options domain.BackupVolumesOptions,
	w io.Writer,
) (result domain.BackupVolumesResult, finalErr error) {
	client, err := d.connect(ctx, nil, target)

	if err != nil {
		return result, err
	}

	defer client.Close()

	if err = client.removeLeftovers(ctx, options.Owner); err != nil {
		return result, err
	}

	criteria := appFilters(app, target, env)
	volumes, skipped, err := client.appVolumes(ctx, criteria)

	if err != nil {
		return result, err
	}

	selected, err := selectVolumes(volumes, options.Volumes)

	if err != nil {
		return result, err
	}

	if len(selected) == 0 {
		return result, domain.ErrNoVolumes
	}

	manifest := options.Manifest
	manifest.Skipped = skipped
	manifest.Volumes = make([]volumearchive.ManifestVolume, len(selected))

	for i, v := range selected {
		manifest.Volumes[i] = volumearchive.ManifestVolume{Key: v.Key, DockerName: v.DockerName, Driver: v.Driver}
	}

	helper := helperSpec{image: helperImageOrDefault(options.HelperImage), target: target.ID(), owner: options.Owner}

	if err = client.ensureImage(ctx, helper.image); err != nil {
		return result, err
	}

	if options.StopContainers {
		stopped, err := client.stopContainers(ctx, criteria, selected, options.Interruptible)

		// Whatever happened, the application runs again. An archive that is complete stays a good backup
		// even if one of its containers doesn't start.
		defer func() {
			if finalErr == nil && options.LeaveStopped {
				return
			}

			result.NotRunning = d.startAgain(client, stopped, options.OnStop)
		}()

		if err != nil {
			return result, err
		}
	}

	archive, err := volumearchive.NewWriter(w, manifest)

	if err != nil {
		return result, err
	}

	for _, v := range selected {
		if err = client.copyVolumeOut(ctx, helper, v, archive); err != nil {
			return result, err
		}
	}

	summary, err := archive.Close()

	if err != nil {
		return result, err
	}

	result.Manifest = manifest
	result.Summary = summary

	return result, nil
}

func (d *docker) RestoreVolumes(
	ctx context.Context,
	target domain.Target,
	app domain.AppID,
	env domain.Environment,
	options domain.RestoreVolumesOptions,
	r io.Reader,
) (result domain.RestoreVolumesResult, finalErr error) {
	archive, err := volumearchive.Open(r)

	if err != nil {
		return result, err
	}

	defer archive.Close()

	manifest := archive.Manifest()

	for _, key := range options.Volumes {
		if !manifest.HasVolume(key) {
			return result, domain.ErrVolumeNotFound
		}
	}

	client, err := d.connect(ctx, nil, target)

	if err != nil {
		return result, err
	}

	defer client.Close()

	if err = client.removeLeftovers(ctx, options.Owner); err != nil {
		return result, err
	}

	criteria := appFilters(app, target, env)
	existing, _, err := client.appVolumes(ctx, criteria)

	if err != nil {
		return result, err
	}

	byKey := make(map[string]domain.VolumeInfo, len(existing))

	for _, v := range existing {
		byKey[v.Key] = v
	}

	// Explicit keys are restored even if the destination does not declare them yet,
	// otherwise only the volumes it declares.
	include := func(key string) bool {
		if len(options.Volumes) > 0 {
			return slices.Contains(options.Volumes, key)
		}

		_, declared := byKey[key]
		return declared
	}

	var keys []string

	for _, v := range manifest.Volumes {
		if include(v.Key) {
			keys = append(keys, v.Key)
		}
	}

	if len(keys) == 0 {
		return result, domain.ErrNoVolumes
	}

	if err = client.refuseShared(ctx, target, app, env, keys); err != nil {
		return result, err
	}

	helper := helperSpec{image: helperImageOrDefault(options.HelperImage), target: target.ID(), owner: options.Owner}

	if err = client.ensureImage(ctx, helper.image); err != nil {
		return result, err
	}

	// Everything that can fail comes before the first container is stopped: the volumes to create, and
	// the room they all need.
	var created []string

	defer func() {
		if finalErr != nil {
			client.removeVolumes(created)
		}
	}()

	volumes := make([]domain.VolumeInfo, len(keys))

	for i, key := range keys {
		v, found := byKey[key]

		if !found {
			if v, err = client.createAppVolume(ctx, target, app, env, options.ProjectName, key); err != nil {
				return result, err
			}

			created = append(created, v.DockerName)
			byKey[key] = v
		}

		volumes[i] = v
	}

	if err = client.checkRoom(ctx, helper, volumes, options.Sizes); err != nil {
		if errors.Is(err, domain.ErrTargetDiskFull) {
			return result, err
		}

		d.logger.Warnw("could not check the room left on the target before a restore", "target", target.ID(), "error", err)
	}

	step := func(step domain.RestoreStep) error {
		if options.OnStep == nil {
			return nil
		}

		return options.OnStep(step)
	}

	if err = step(domain.RestoreStepStopping); err != nil {
		return result, err
	}

	stopped, err := client.stopContainers(ctx, criteria, volumes, options.Interruptible)

	if err == nil {
		err = step(domain.RestoreStepReplacing)
	}

	if err == nil {
		err = archive.Volumes(include, func(key string, root *volumearchive.RootInfo, content io.Reader) error {
			v := byKey[key]

			if !slices.Contains(created, v.DockerName) {
				result.Touched = append(result.Touched, key)
			}

			if err := client.copyVolumeIn(ctx, helper, v, root, content); err != nil {
				return err
			}

			result.Restored = append(result.Restored, key)
			return nil
		})
	}

	if err != nil {
		// An application must not start on half of its data. The caller puts the safety backup back.
		if len(result.Touched) == 0 && !options.Dirty {
			result.NotRunning = d.startAgain(client, stopped, options.OnStop)
		}

		return result, err
	}

	if err = step(domain.RestoreStepStarting); err != nil {
		d.logger.Warnw("could not record the step of a restore", "error", err)
	}

	result.NotRunning = d.startAgain(client, stopped, options.OnStop)

	for _, service := range client.watch(ctx, stopped, d.startWatch) {
		if !slices.Contains(result.NotRunning, service) {
			result.NotRunning = append(result.NotRunning, service)
		}
	}

	return result, nil
}

// Named volumes managed by checkship for the given filters, and the other mounts
// of the matching containers.
func (c *client) appVolumes(ctx context.Context, criteria filters.Args) ([]domain.VolumeInfo, []volumearchive.SkippedMount, error) {
	list, err := c.api.VolumeList(ctx, volume.ListOptions{Filters: criteria})

	if err != nil {
		return nil, nil, err
	}

	byName := make(map[string]*domain.VolumeInfo, len(list.Volumes))
	infos := make([]*domain.VolumeInfo, 0, len(list.Volumes))

	for _, v := range list.Volumes {
		key := v.Labels[api.VolumeLabel]

		if volumearchive.ValidateVolumeKey(key) != nil {
			continue // Not created by compose, nothing to key it on
		}

		info := &domain.VolumeInfo{Key: key, DockerName: v.Name, Driver: v.Driver}
		byName[v.Name] = info
		infos = append(infos, info)
	}

	containers, err := c.api.ContainerList(ctx, container.ListOptions{All: true, Filters: criteria})

	if err != nil {
		return nil, nil, err
	}

	var skipped []volumearchive.SkippedMount
	seen := make(map[string]bool)

	for _, cont := range containers {
		service := cont.Labels[api.ServiceLabel]

		for _, m := range cont.Mounts {
			if m.Type == mount.TypeVolume {
				if info, managed := byName[m.Name]; managed {
					if !slices.Contains(info.Services, service) {
						info.Services = append(info.Services, service)
					}
					continue
				}
			}

			kind := ""

			switch {
			case m.Type == mount.TypeBind:
				kind = "bind"
			case m.Type == mount.TypeVolume && anonymousVolumeName.MatchString(m.Name):
				kind = "anonymous"
			case m.Type == mount.TypeVolume:
				kind = "external"
			default:
				continue // tmpfs, npipe, cluster: nothing on disk to save
			}

			skip := volumearchive.SkippedMount{Service: service, Kind: kind, Source: m.Source, Target: m.Destination}

			if kind == "external" {
				skip.Source = m.Name
			}

			id := skip.Service + "|" + skip.Kind + "|" + skip.Source + "|" + skip.Target

			if !seen[id] {
				seen[id] = true
				skipped = append(skipped, skip)
			}
		}
	}

	result := make([]domain.VolumeInfo, len(infos))

	for i, info := range infos {
		sort.Strings(info.Services)
		result[i] = *info
	}

	sort.Slice(result, func(i, j int) bool { return result[i].Key < result[j].Key })
	sort.Slice(skipped, func(i, j int) bool {
		if skipped[i].Service != skipped[j].Service {
			return skipped[i].Service < skipped[j].Service
		}
		return skipped[i].Target < skipped[j].Target
	})

	return result, skipped, nil
}

func selectVolumes(volumes []domain.VolumeInfo, keys []string) ([]domain.VolumeInfo, error) {
	if len(keys) == 0 {
		return volumes, nil
	}

	selected := make([]domain.VolumeInfo, 0, len(keys))

	for _, key := range keys {
		idx := slices.IndexFunc(volumes, func(v domain.VolumeInfo) bool { return v.Key == key })

		if idx < 0 {
			return nil, domain.ErrVolumeNotFound
		}

		selected = append(selected, volumes[idx])
	}

	return selected, nil
}

func helperImageOrDefault(img string) string {
	if img == "" {
		return DefaultHelperImage
	}

	return img
}

// Pulls the image when the target does not have it yet.
func (c *client) ensureImage(ctx context.Context, ref string) error {
	if _, _, err := c.api.ImageInspectWithRaw(ctx, ref); err == nil {
		return nil
	} else if !errdefs.IsNotFound(err) {
		return err
	}

	rc, err := c.api.ImagePull(ctx, ref, image.PullOptions{})

	if err != nil {
		return apperr.Wrap(domain.ErrHelperImagePullFailed, err)
	}

	defer rc.Close()

	// The pull happens while the progress stream is read
	if _, err = io.Copy(io.Discard, rc); err != nil {
		return apperr.Wrap(domain.ErrHelperImagePullFailed, err)
	}

	return nil
}

// Creates a volume the way compose would, so the next deployment adopts it
// instead of refusing it.
func (c *client) createAppVolume(ctx context.Context, target domain.Target, app domain.AppID, env domain.Environment, projectName, key string) (domain.VolumeInfo, error) {
	if projectName == "" {
		return domain.VolumeInfo{}, domain.ErrVolumeNotFound
	}

	name := projectName + "_" + key

	// Docker gives an existing volume back when asked to create it. This one is not in the volumes of the
	// environment, so it belongs to something else.
	if _, err := c.api.VolumeInspect(ctx, name); err == nil {
		return domain.VolumeInfo{}, domain.ErrVolumeShared
	} else if !errdefs.IsNotFound(err) {
		return domain.VolumeInfo{}, err
	}

	created, err := c.api.VolumeCreate(ctx, volume.CreateOptions{
		Name:   name,
		Driver: "local",
		Labels: map[string]string{
			api.ProjectLabel: projectName,
			api.VolumeLabel:  key,
			api.VersionLabel: api.ComposeVersion,
			AppLabel:         string(app),
			TargetLabel:      string(target.ID()),
			EnvironmentLabel: string(env),
		},
	})

	if err != nil {
		return domain.VolumeInfo{}, err
	}

	return domain.VolumeInfo{Key: key, DockerName: created.Name, Driver: created.Driver}, nil
}

// Removes the volumes a failed restore created, nothing uses them yet.
func (c *client) removeVolumes(names []string) {
	ctx, cancel := context.WithTimeout(context.Background(), cleanupTimeout)
	defer cancel()

	for _, name := range names {
		_ = c.api.VolumeRemove(ctx, name, false)
	}
}

// A volume with its own name in the compose file (`name:`) is the same one in both environments, and
// belongs to the first that was deployed. Restoring the other would replace the data of the first.
func (c *client) refuseShared(ctx context.Context, target domain.Target, app domain.AppID, env domain.Environment, keys []string) error {
	list, err := c.api.VolumeList(ctx, volume.ListOptions{Filters: filters.NewArgs(filters.Arg("label", AppLabel+"="+string(app)))})

	if err != nil {
		return err
	}

	containers, err := c.api.ContainerList(ctx, container.ListOptions{All: true, Filters: appFilters(app, target, env)})

	if err != nil {
		return err
	}

	for _, v := range list.Volumes {
		if v.Labels[EnvironmentLabel] == string(env) || !slices.Contains(keys, v.Labels[api.VolumeLabel]) {
			continue
		}

		for _, cont := range containers {
			if slices.ContainsFunc(cont.Mounts, func(m types.MountPoint) bool { return m.Type == mount.TypeVolume && m.Name == v.Name }) {
				return domain.ErrVolumeShared
			}
		}
	}

	return nil
}
