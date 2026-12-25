package domain

import (
	"context"
	"slices"
	"time"

	auth "github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	shared "github.com/checkship-deploy/checkship/pkg/domain"
	"github.com/checkship-deploy/checkship/pkg/event"
	"github.com/checkship-deploy/checkship/pkg/id"
	"github.com/checkship-deploy/checkship/pkg/monad"
	"github.com/checkship-deploy/checkship/pkg/storage"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
)

const (
	RestoreStatusPending   RestoreStatus = "pending"
	RestoreStatusRunning   RestoreStatus = "running"
	RestoreStatusSucceeded RestoreStatus = "succeeded"
	RestoreStatusFailed    RestoreStatus = "failed"

	RestoreStepChecking    RestoreStep = "checking"     // The archive, against its checksum
	RestoreStepSaving      RestoreStep = "saving"       // The safety backup
	RestoreStepStopping    RestoreStep = "stopping"     // The containers
	RestoreStepReplacing   RestoreStep = "replacing"    // The volumes. A cut-off restore may have emptied them
	RestoreStepPuttingBack RestoreStep = "putting_back" // The safety backup, after a failure
	RestoreStepStarting    RestoreStep = "starting"     // The containers

	RestoreOutcomePutBack RestoreOutcome = "put_back" // The volumes are as they were before
	RestoreOutcomeStopped RestoreOutcome = "stopped"  // Volumes are half replaced: the application is kept stopped
)

var (
	ErrRestoreCancelled = ErrBackupCancelled
	// An earlier restore left other volumes half replaced: the application can't start without them
	ErrVolumesHalfReplaced = apperr.New("volumes_half_replaced")
)

type (
	RestoreID      string
	RestoreStatus  string
	RestoreStep    string
	RestoreOutcome string

	// Puts the volumes of a backup back into an application environment. Kept so
	// the outcome stays visible once its job is gone: a restore is never retried
	// on its own, since each attempt stops the application.
	Restore struct {
		event.Emitter

		id            RestoreID
		backup        BackupID
		app           AppID
		environment   Environment
		target        TargetID
		volumes       VolumeKeys // Asked for, every volume the destination declares if empty
		snapshotFirst bool       // Back up the destination before replacing its volumes
		status        RestoreStatus
		restored      VolumeKeys
		snapshot      monad.Maybe[BackupID]
		stopped       []string // Containers this restore stopped, to start again even if checkship was cut off
		outcome       RestoreOutcome
		errorCode     monad.Maybe[string]
		requested     shared.Action[auth.UserID]
		finishedAt    monad.Maybe[time.Time]
	}

	RestoresReader interface {
		GetByID(context.Context, RestoreID) (Restore, error)
		GetByBackup(context.Context, BackupID) ([]Restore, error)
		// The newest one into an application environment, whatever its state. The given one is left out.
		GetLatest(context.Context, AppID, Environment, RestoreID) (Restore, error)
		// True when a restore that isn't finished reads this backup, or keeps it as its safety backup.
		IsInUse(context.Context, BackupID) (bool, error)
	}

	RestoresWriter interface {
		Write(context.Context, ...*Restore) error
	}

	RestoresStore interface {
		RestoresReader
		RestoresWriter
	}

	RestoreRequested struct {
		bus.Notification

		ID            RestoreID
		Backup        BackupID
		App           AppID
		AppName       AppName
		Environment   Environment
		Target        TargetID
		Volumes       VolumeKeys
		SnapshotFirst bool
		Requested     shared.Action[auth.UserID]
	}

	RestoreStarted struct {
		bus.Notification

		ID        RestoreID
		App       AppID
		StartedAt time.Time
	}

	RestoreStepped struct {
		bus.Notification

		ID   RestoreID
		App  AppID
		Step RestoreStep
		// Set from the moment the first volume is replaced: if the restore is cut off then, the application
		// must stay stopped until its volumes are whole again.
		Outcome RestoreOutcome
	}

	// The safety backup has an ID. Saved before anything is touched: a restore that comes back after it
	// was cut off must never back up half-replaced volumes over the good ones.
	RestoreSnapshotChosen struct {
		bus.Notification

		ID       RestoreID
		Snapshot BackupID
	}

	// Its containers are about to be stopped.
	RestoreContainersStopped struct {
		bus.Notification

		ID         RestoreID
		Containers []string
	}

	RestoreSucceeded struct {
		bus.Notification

		ID         RestoreID
		App        AppID
		Restored   VolumeKeys
		NotRunning []string // Services that don't stay up with the restored data
		FinishedAt time.Time
	}

	RestoreFailed struct {
		bus.Notification

		ID         RestoreID
		App        AppID
		ErrorCode  string
		Outcome    RestoreOutcome // Empty when no volume was touched
		Touched    VolumeKeys     // Left half replaced, as far as it is known
		NotRunning []string       // Services that didn't start again
		FinishedAt time.Time
	}
)

func (RestoreRequested) Name_() string { return "deployment.event.restore_requested" }
func (RestoreStarted) Name_() string   { return "deployment.event.restore_started" }
func (RestoreStepped) Name_() string   { return "deployment.event.restore_stepped" }
func (RestoreSnapshotChosen) Name_() string {
	return "deployment.event.restore_snapshot_chosen"
}
func (RestoreContainersStopped) Name_() string {
	return "deployment.event.restore_containers_stopped"
}
func (RestoreSucceeded) Name_() string { return "deployment.event.restore_succeeded" }
func (RestoreFailed) Name_() string    { return "deployment.event.restore_failed" }

// Requests the restore of a backup into an application environment, which may
// be another environment or another application than the one it came from.
func NewRestore(
	backup Backup,
	app App,
	env Environment,
	volumes []string,
	snapshotFirst bool,
	uid auth.UserID,
) (r Restore, err error) {
	result, err := backup.Restorable()

	if err != nil {
		return r, err
	}

	if app.cleanupRequested.HasValue() {
		return r, ErrAppCleanupRequested
	}

	if _, err = EnvironmentFrom(string(env)); err != nil {
		return r, err
	}

	for _, key := range volumes {
		if !slices.ContainsFunc(result.Volumes, func(v volumearchive.VolumeStats) bool { return v.Key == key }) {
			return r, ErrVolumeNotFound
		}
	}

	r.apply(RestoreRequested{
		ID:            id.New[RestoreID](),
		Backup:        backup.id,
		App:           app.id,
		AppName:       app.name,
		Environment:   env,
		Target:        app.Config(env).Target(),
		Volumes:       volumes,
		SnapshotFirst: snapshotFirst,
		Requested:     shared.NewAction(uid),
	})

	return r, nil
}

// Recreates a restore from the persistent storage.
func RestoreFrom(scanner storage.Scanner) (r Restore, err error) {
	var (
		snapshot    monad.Maybe[string] // Maybe cannot scan into a named string type
		outcome     monad.Maybe[string]
		stopped     VolumeKeys
		requestedAt time.Time
		requestedBy auth.UserID
	)

	err = scanner.Scan(
		&r.id,
		&r.backup,
		&r.app,
		&r.environment,
		&r.target,
		&r.volumes,
		&r.snapshotFirst,
		&r.status,
		&r.restored,
		&snapshot,
		&r.errorCode,
		&requestedAt,
		&requestedBy,
		&r.finishedAt,
		&stopped,
		&outcome,
	)

	r.stopped = stopped
	r.outcome = RestoreOutcome(outcome.Get(""))

	r.requested = shared.ActionFrom(requestedBy, requestedAt)

	if id, isSet := snapshot.TryGet(); isSet {
		r.snapshot.Set(BackupID(id))
	}

	return r, err
}

func (r *Restore) Started() {
	if r.status != RestoreStatusPending {
		return
	}

	r.apply(RestoreStarted{ID: r.id, App: r.app, StartedAt: time.Now().UTC()})
}

func (r *Restore) AtStep(step RestoreStep) {
	evt := RestoreStepped{ID: r.id, App: r.app, Step: step}

	if step == RestoreStepReplacing {
		evt.Outcome = RestoreOutcomeStopped
	}

	r.apply(evt)
}

func (r *Restore) SavesIn(snapshot BackupID) {
	r.apply(RestoreSnapshotChosen{ID: r.id, Snapshot: snapshot})
}

func (r *Restore) StopsContainers(ids []string) {
	r.apply(RestoreContainersStopped{ID: r.id, Containers: ids})
}

func (r *Restore) Succeeded(restored []string, notRunning ...string) {
	r.apply(RestoreSucceeded{
		ID:         r.id,
		App:        r.app,
		Restored:   restored,
		NotRunning: notRunning,
		FinishedAt: time.Now().UTC(),
	})
}

// Gives up on a restore that still waits.
func (r *Restore) Cancel() error {
	if r.status != RestoreStatusPending {
		return ErrBackupStarted
	}

	r.Failed(ErrRestoreCancelled, "", nil)

	return nil
}

func (r *Restore) Failed(err error, outcome RestoreOutcome, touched []string, notRunning ...string) {
	r.apply(RestoreFailed{
		ID:         r.id,
		App:        r.app,
		ErrorCode:  errorCode(err),
		Outcome:    outcome,
		Touched:    touched,
		NotRunning: notRunning,
		FinishedAt: time.Now().UTC(),
	})
}

// Finished restores are not run again by a job that comes back after a restart.
func (r *Restore) IsFinished() bool {
	return r.status == RestoreStatusSucceeded || r.status == RestoreStatusFailed
}

func (r *Restore) ID() RestoreID            { return r.id }
func (r *Restore) Backup() BackupID         { return r.backup }
func (r *Restore) App() AppID               { return r.app }
func (r *Restore) Environment() Environment { return r.environment }
func (r *Restore) Target() TargetID         { return r.target }
func (r *Restore) Volumes() []string        { return r.volumes }
func (r *Restore) SnapshotFirst() bool      { return r.snapshotFirst }
func (r *Restore) Status() RestoreStatus    { return r.status }

// The volumes replaced, or the ones a failure left half replaced.
func (r *Restore) Restored() []string                    { return r.restored }
func (r *Restore) Snapshot() monad.Maybe[BackupID]       { return r.snapshot }
func (r *Restore) Stopped() []string                     { return r.stopped }
func (r *Restore) Outcome() RestoreOutcome               { return r.outcome }
func (r *Restore) ErrorCode() monad.Maybe[string]        { return r.errorCode }
func (r *Restore) Requested() shared.Action[auth.UserID] { return r.requested }

func (r *Restore) apply(e event.Event) {
	switch v := e.(type) {
	case RestoreRequested:
		r.id = v.ID
		r.backup = v.Backup
		r.app = v.App
		r.environment = v.Environment
		r.target = v.Target
		r.volumes = v.Volumes
		r.snapshotFirst = v.SnapshotFirst
		r.requested = v.Requested
		r.status = RestoreStatusPending
	case RestoreStarted:
		r.status = RestoreStatusRunning
	case RestoreStepped:
		if v.Outcome != "" {
			r.outcome = v.Outcome
		}
	case RestoreSnapshotChosen:
		r.snapshot.Set(v.Snapshot)
	case RestoreContainersStopped:
		r.stopped = v.Containers
	case RestoreSucceeded:
		r.status = RestoreStatusSucceeded
		r.restored = v.Restored
		r.outcome = ""
		r.finishedAt.Set(v.FinishedAt)
	case RestoreFailed:
		r.status = RestoreStatusFailed
		r.errorCode.Set(v.ErrorCode)
		r.outcome = v.Outcome
		r.restored = v.Touched
		r.finishedAt.Set(v.FinishedAt)
	}

	event.Store(r, e)
}
