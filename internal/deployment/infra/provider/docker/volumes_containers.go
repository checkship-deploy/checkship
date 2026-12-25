package docker

import (
	"context"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/docker/compose/v2/pkg/api"
	"github.com/docker/docker/api/types"
	"github.com/docker/docker/api/types/container"
	"github.com/docker/docker/api/types/filters"
	"github.com/docker/docker/errdefs"
)

const (
	defaultStartWatch   = 12 * time.Second // How long containers are watched once restored
	healthyDependency   = "service_healthy"
	healthyWait         = time.Minute // For a dependency before what needs it starts
	restartAttempts     = 2
	restartAttemptPause = time.Second
)

// Changes how long the containers of a restored application are watched. Used for testing.
func WithStartWatch(watch time.Duration) DockerOptions {
	return func(d *docker) { d.startWatch = watch }
}

// Stops what writes in the given volumes: the containers of the environment, and any other that mounts
// one of them. Returns every container to start again, the ones stopped by an earlier run included,
// even when it fails. They are recorded before the first one is stopped.
func (c *client) stopContainers(ctx context.Context, criteria filters.Args, volumes []domain.VolumeInfo, job domain.Interruptible) ([]string, error) {
	stopped := slices.Clone(job.Stopped)
	users := []filters.Args{criteria.Clone()}

	for _, v := range volumes {
		users = append(users, filters.NewArgs(filters.Arg("volume", v.DockerName)))
	}

	var running []types.Container

	for _, by := range users {
		for _, status := range []string{"running", "restarting", "paused"} {
			by.Add("status", status)
		}

		list, err := c.api.ContainerList(ctx, container.ListOptions{Filters: by})

		if err != nil {
			return stopped, err
		}

		for _, cont := range list {
			if cont.Labels[HelperLabel] == "" && !slices.ContainsFunc(running, func(r types.Container) bool { return r.ID == cont.ID }) {
				running = append(running, cont)
			}
		}
	}

	for _, cont := range running {
		if !slices.Contains(stopped, cont.ID) {
			stopped = append(stopped, cont.ID)
		}
	}

	if len(running) == 0 {
		return stopped, nil
	}

	if job.OnStop != nil {
		if err := job.OnStop(stopped); err != nil {
			return stopped, err
		}
	}

	// What depends on a service stops before it, so an application can still write to its database
	running = byDependencies(running)
	slices.Reverse(running)

	for _, cont := range running {
		if err := c.api.ContainerStop(ctx, cont.ID, container.StopOptions{}); err != nil {
			return stopped, err
		}
	}

	return stopped, nil
}

func (d *docker) StartContainers(ctx context.Context, target domain.Target, ids []string) ([]string, error) {
	client, err := d.connect(ctx, nil, target)

	if err != nil {
		return nil, err
	}

	defer client.Close()

	return client.startAll(ids)
}

// Starts the given containers, dependencies first, and records that nothing is stopped any more.
// Returns the services that don't start. Runs even when the job context is done, so an interrupted
// copy does not leave the application down.
func (d *docker) startAgain(client *client, ids []string, record func([]string) error) []string {
	if len(ids) == 0 {
		return nil
	}

	failed, err := client.startAll(ids)

	if err != nil {
		d.logger.Errorw("some containers did not start again after their volumes were copied", "services", failed, "error", err)
	}

	if len(failed) == 0 && err == nil && record != nil {
		if err = record(nil); err != nil {
			d.logger.Warnw("could not record that the containers run again", "error", err)
		}
	}

	return failed
}

func (c *client) startAll(ids []string) (failed []string, err error) {
	ctx, cancel := context.WithTimeout(context.Background(), cleanupTimeout)
	defer cancel()

	list, err := c.containers(ctx, ids)

	if err != nil {
		return nil, err
	}

	var (
		errs      []error
		byService = make(map[string]string, len(list))
	)

	for _, cont := range list {
		byService[serviceKey(cont, cont.Labels[api.ServiceLabel])] = cont.ID
	}

	for _, cont := range list {
		for service, condition := range dependencies(cont) {
			if id, isKnown := byService[serviceKey(cont, service)]; isKnown && condition == healthyDependency {
				c.waitHealthy(ctx, id)
			}
		}

		for attempt := 1; ; attempt++ {
			err := c.api.ContainerStart(ctx, cont.ID, container.StartOptions{})

			if err == nil || errdefs.IsNotFound(err) {
				break
			}

			if attempt == restartAttempts {
				failed = append(failed, serviceName(cont))
				errs = append(errs, err)
				break
			}

			time.Sleep(restartAttemptPause)
		}
	}

	return failed, errors.Join(errs...)
}

// The given containers that still exist, dependencies first.
func (c *client) containers(ctx context.Context, ids []string) ([]types.Container, error) {
	all, err := c.api.ContainerList(ctx, container.ListOptions{All: true})

	if err != nil {
		return nil, err
	}

	return byDependencies(slices.DeleteFunc(all, func(cont types.Container) bool { return !slices.Contains(ids, cont.ID) })), nil
}

func (c *client) waitHealthy(ctx context.Context, id string) {
	ctx, cancel := context.WithTimeout(ctx, healthyWait)
	defer cancel()

	for {
		info, err := c.api.ContainerInspect(ctx, id)

		if err != nil || info.State == nil || !info.State.Running || info.State.Health == nil || info.State.Health.Status != types.Starting {
			return
		}

		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Second):
		}
	}
}

// Follows containers for a moment after their data was replaced. Returns the services that stop with
// an error, restart in a loop or fail their health check.
func (c *client) watch(ctx context.Context, ids []string, during time.Duration) []string {
	if len(ids) == 0 {
		return nil
	}

	var (
		end      = time.Now().Add(during)
		restarts = make(map[string]int, len(ids))
	)

	for first := true; ; first = false {
		var (
			bad     []string
			settled = true
		)

		for _, id := range ids {
			info, err := c.api.ContainerInspect(ctx, id)

			if err != nil || info.State == nil {
				continue // Removed since, or the target is gone: nothing to say about it
			}

			if first {
				restarts[id] = info.RestartCount
			}

			state := info.State
			ok := state.Running && !state.Restarting && info.RestartCount == restarts[id]

			if state.Health != nil && state.Health.Status == types.Unhealthy {
				ok = false
			}

			if !state.Running && !state.Restarting && state.ExitCode == 0 {
				ok = true // Its work is done, like a migration
			} else if state.Health == nil || state.Health.Status != types.Healthy {
				settled = false // Nothing says it is fine: watch it to the end
			}

			if !ok {
				name := info.Name

				if info.Config != nil && info.Config.Labels[api.ServiceLabel] != "" {
					name = info.Config.Labels[api.ServiceLabel]
				}

				if name = strings.TrimPrefix(name, "/"); !slices.Contains(bad, name) {
					bad = append(bad, name)
				}
			}
		}

		if settled || time.Now().After(end) {
			slices.Sort(bad)
			return bad
		}

		select {
		case <-ctx.Done():
			return bad
		case <-time.After(min(time.Second, max(during/10, time.Millisecond))):
		}
	}
}

func serviceName(cont types.Container) string {
	if name := cont.Labels[api.ServiceLabel]; name != "" {
		return name
	}

	if len(cont.Names) > 0 {
		return strings.TrimPrefix(cont.Names[0], "/")
	}

	return cont.ID
}

func serviceKey(cont types.Container, service string) string {
	return cont.Labels[api.ProjectLabel] + "/" + service
}

// Services a container depends on with the condition it waits for, as compose writes them:
// "db:service_healthy:false,cache:service_started:true".
func dependencies(cont types.Container) map[string]string {
	result := make(map[string]string)

	for _, dependency := range strings.Split(cont.Labels[api.DependenciesLabel], ",") {
		parts := strings.Split(dependency, ":")

		if parts[0] == "" {
			continue
		}

		result[parts[0]] = ""

		if len(parts) > 1 {
			result[parts[0]] = parts[1]
		}
	}

	return result
}

// Sorts containers so each comes after the ones it depends on.
func byDependencies(containers []types.Container) []types.Container {
	sorted := make([]types.Container, 0, len(containers))
	visited := make(map[string]bool, len(containers))

	var visit func(types.Container)

	visit = func(cont types.Container) {
		if visited[cont.ID] {
			return
		}

		visited[cont.ID] = true
		needs := dependencies(cont)

		for _, other := range containers {
			if _, needed := needs[other.Labels[api.ServiceLabel]]; needed && other.Labels[api.ProjectLabel] == cont.Labels[api.ProjectLabel] {
				visit(other)
			}
		}

		sorted = append(sorted, cont)
	}

	for _, cont := range containers {
		visit(cont)
	}

	return sorted
}
