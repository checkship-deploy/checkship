package cleanup_app

import (
	"context"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/app"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/bus"
)

// Settings of the backups taken before checkship removes volumes.
type Options interface {
	BackupBeforeCleanup() bool
}

func OnAppEnvChangedHandler(scheduler bus.Scheduler, options ...Options) bus.SignalHandler[domain.AppEnvChanged] {
	return func(ctx context.Context, evt domain.AppEnvChanged) error {
		if !evt.TargetHasChanged() {
			return nil
		}

		// Moving the data needs a backup; otherwise the setting decides
		backup := evt.MoveVolumes || (len(options) > 0 && options[0].BackupBeforeCleanup())

		return scheduler.Queue(ctx, Command{
			AppID:       string(evt.ID),
			TargetID:    string(evt.OldConfig.Target()),
			Environment: string(evt.Environment),
			From:        evt.OldConfig.Version(),
			To:          time.Now().UTC(),
			Backup:      backup,
			Trigger:     string(domain.BackupTriggerBeforeTargetChange),
			MoveVolumes: evt.MoveVolumes,
			RequestedBy: string(evt.ChangedBy.Get("")),
		}, jobOptions(evt.Name, evt.Environment, evt.ID)...)
	}
}

// In the group of the deployments, backups and restores of the environment: its volumes are never removed
// while one of them runs. Once started, containers may be stopped and volumes half removed, so it can't
// be cancelled then.
func jobOptions(name domain.AppName, env domain.Environment, id domain.AppID) []bus.JobOptions {
	return []bus.JobOptions{
		bus.WithGroup(app.EnvironmentGroup(domain.ProjectName(name, env, id))),
		bus.WithPolicy(bus.JobPolicyCancellable | bus.JobPolicyNotOnceStarted),
	}
}
