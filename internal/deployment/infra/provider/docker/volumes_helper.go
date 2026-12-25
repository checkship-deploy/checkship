package docker

import (
	"context"
	"errors"
	"fmt"
	"io"
	"path"
	"strconv"
	"strings"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/id"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
	"github.com/docker/docker/api/types/container"
	"github.com/docker/docker/api/types/filters"
	"github.com/docker/docker/api/types/mount"
)

const (
	HelperLabel      = "app.checkship.helper"       // Marks the short-lived containers used to copy volumes
	HelperOwnerLabel = "app.checkship.helper.owner" // Backup or restore it works for
	helperMountPath  = "/v"
	helperRootName   = "v" // Name Docker gives to the root entry when copying helperMountPath
	noRoomExitCode   = 3   // Of the script that checks the room left
)

type helperSpec struct {
	image  string
	target domain.TargetID
	owner  string
}

// Creates a container that mounts volumes: one at helperMountPath, or several under it. It has no
// network, and only the rights needed to read, empty and own files whoever they belong to. The image
// may be a custom one: its user, entrypoint and content don't count.
func (c *client) createHelper(ctx context.Context, spec helperSpec, readOnly bool, script string, volumes ...string) (string, error) {
	mounts := make([]mount.Mount, len(volumes))

	for i, name := range volumes {
		mounts[i] = mount.Mount{
			Type:          mount.TypeVolume,
			Source:        name,
			Target:        helperMountPath,
			ReadOnly:      readOnly,
			VolumeOptions: &mount.VolumeOptions{NoCopy: true}, // Never fill an empty volume from the image
		}

		if len(volumes) > 1 {
			mounts[i].Target = path.Join(helperMountPath, strconv.Itoa(i))
		}
	}

	labels := map[string]string{HelperLabel: "true", TargetLabel: string(spec.target)}

	if spec.owner != "" {
		labels[HelperOwnerLabel] = spec.owner
	}

	resp, err := c.api.ContainerCreate(ctx,
		&container.Config{
			Image:       spec.image,
			User:        "0:0",
			Entrypoint:  []string{"sh", "-c", script},
			Labels:      labels,
			Healthcheck: &container.HealthConfig{Test: []string{"NONE"}},
		},
		&container.HostConfig{
			Mounts:      mounts,
			NetworkMode: "none",
			CapDrop:     []string{"ALL"},
			CapAdd:      []string{"CHOWN", "DAC_OVERRIDE", "DAC_READ_SEARCH", "FOWNER", "FSETID"},
			SecurityOpt: []string{"no-new-privileges"},
		},
		nil, nil, "checkship-helper-"+id.New[string](),
	)

	if err != nil {
		return "", err
	}

	return resp.ID, nil
}

func (c *client) removeHelper(id string) error {
	ctx, cancel := context.WithTimeout(context.Background(), cleanupTimeout)
	defer cancel()

	return c.api.ContainerRemove(ctx, id, container.RemoveOptions{Force: true})
}

// Removes the helpers a job left behind when checkship was cut off.
func (c *client) removeLeftovers(ctx context.Context, owner string) error {
	if owner == "" {
		return nil
	}

	left, err := c.api.ContainerList(ctx, container.ListOptions{All: true, Filters: filters.NewArgs(
		filters.Arg("label", HelperLabel+"=true"),
		filters.Arg("label", HelperOwnerLabel+"="+owner),
	)})

	if err != nil {
		return err
	}

	for _, cont := range left {
		if err = c.removeHelper(cont.ID); err != nil {
			return err
		}
	}

	return nil
}

// Runs the script of a helper to its end and returns its exit code.
func (c *client) runHelper(ctx context.Context, helper string) (int64, error) {
	waitCh, errCh := c.api.ContainerWait(ctx, helper, container.WaitConditionNextExit)

	if err := c.api.ContainerStart(ctx, helper, container.StartOptions{}); err != nil {
		return 0, err
	}

	select {
	case <-ctx.Done():
		return 0, ctx.Err()
	case err := <-errCh:
		return 0, err
	case res := <-waitCh:
		return res.StatusCode, nil
	}
}

func (c *client) copyVolumeOut(ctx context.Context, spec helperSpec, v domain.VolumeInfo, archive *volumearchive.Writer) error {
	helper, err := c.createHelper(ctx, spec, true, "true", v.DockerName)

	if err != nil {
		return copyError(err)
	}

	// Left behind if that fails, which is no reason to throw a good copy away
	defer func() { _ = c.removeHelper(helper) }()

	content, _, err := c.api.CopyFromContainer(ctx, helper, helperMountPath)

	if err != nil {
		return copyError(err)
	}

	defer content.Close()

	if _, err = archive.AddVolume(v.Key, content, helperRootName); err != nil {
		return copyError(err)
	}

	return nil
}

func (c *client) copyVolumeIn(ctx context.Context, spec helperSpec, v domain.VolumeInfo, root *volumearchive.RootInfo, content io.Reader) error {
	// Empty the volume first so files removed since the backup do not come back,
	// and give its root the owner and mode it had.
	script := "find " + helperMountPath + " -mindepth 1 -delete"

	if root != nil {
		script += fmt.Sprintf(" && chown %d:%d %s && chmod %o %s", root.UID, root.GID, helperMountPath, root.Mode&0o7777, helperMountPath)
	}

	helper, err := c.createHelper(ctx, spec, false, script, v.DockerName)

	if err != nil {
		return copyError(err)
	}

	defer func() { _ = c.removeHelper(helper) }()

	code, err := c.runHelper(ctx, helper)

	if err != nil {
		return copyError(err)
	}

	if code != 0 {
		return copyError(fmt.Errorf("emptying volume %s exited with %d", v.DockerName, code))
	}

	// CopyUIDGID would give every file to the user of the helper instead of its own
	return copyError(c.api.CopyToContainer(ctx, helper, helperMountPath, content, container.CopyToContainerOptions{}))
}

// Compares the room each volume needs with what its disk has left, counting what the restore frees.
// Volumes on the same disk are added up.
func (c *client) checkRoom(ctx context.Context, spec helperSpec, volumes []domain.VolumeInfo, sizes map[string]int64) error {
	if len(sizes) == 0 {
		return nil
	}

	var (
		names = make([]string, len(volumes))
		needs = make([]string, len(volumes))
		dirs  = make([]string, len(volumes))
	)

	for i, v := range volumes {
		names[i] = v.DockerName
		needs[i] = strconv.FormatInt((sizes[v.Key]+1023)/1024, 10)
		dirs[i] = path.Join(helperMountPath, strconv.Itoa(i))
	}

	if len(volumes) == 1 {
		dirs[0] = helperMountPath
	}

	helper, err := c.createHelper(ctx, spec, true, roomScript(dirs, needs), names...)

	if err != nil {
		return err
	}

	defer func() { _ = c.removeHelper(helper) }()

	switch code, err := c.runHelper(ctx, helper); {
	case err != nil:
		return err
	case code == noRoomExitCode:
		return domain.ErrTargetDiskFull
	case code != 0:
		return fmt.Errorf("checking the room left exited with %d", code)
	default:
		return nil
	}
}

func roomScript(dirs, needs []string) string {
	return "for d in " + strings.Join(dirs, " ") + "; do " +
		`echo "$(stat -c %d $d) $(df -Pk $d | awk 'END { print $4 }') $(du -sk $d | cut -f1)"; done | ` +
		`awk -v needs="` + strings.Join(needs, " ") + `" '` +
		`BEGIN { split(needs, need, " ") } ` +
		`NF != 3 { bad = 1 } ` +
		`{ left[$1] = $2; want[$1] += need[NR] - $3 } ` +
		`END { if (bad) exit 4; for (d in want) if (want[d] > left[d]) exit ` + strconv.Itoa(noRoomExitCode) + ` }'`
}

// Errors that already have a code (checkship's own disk is full) keep it.
func copyError(err error) error {
	if err == nil {
		return nil
	}

	if _, known := apperr.As[apperr.Error](err); known {
		return err
	}

	if strings.Contains(err.Error(), "no space left on device") {
		return apperr.Wrap(domain.ErrTargetDiskFull, err)
	}

	return apperr.Wrap(domain.ErrVolumeCopyFailed, errors.Join(err))
}
