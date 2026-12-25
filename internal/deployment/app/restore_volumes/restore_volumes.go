package restore_volumes

import (
	"context"
	"errors"
	"io"
	"slices"

	"github.com/checkship-deploy/checkship/internal/deployment/app/backup_volumes"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
)

type (
	// Replaces the volumes of an application environment with a backup. The
	// outcome is recorded on the restore and never retried automatically: each
	// attempt stops the application. If checkship is cut off meanwhile, the job
	// comes back and starts over from what was recorded.
	Command struct {
		bus.Command[bus.UnitType]

		ID string `json:"id"`
	}

	Options interface {
		BackupHelperImage() string
		BackupsMaxUploadSize() int64
	}

	handler struct {
		restores domain.RestoresReader
		writer   domain.RestoresWriter
		backups  domain.BackupsReader
		apps     domain.AppsReader
		targets  domain.TargetsReader
		files    domain.BackupFiles
		provider domain.Provider
		runner   *backup_volumes.Runner
		options  Options
		logger   log.Logger
	}

	// What earlier runs left behind.
	leftover struct {
		dirty     bool     // Volumes may be half replaced: until they are whole, the application must not start
		touched   []string // Those volumes, when they are known
		stopped   []string // Containers to start again
		inherited bool     // The safety backup is the one of an earlier restore, it may not hold every volume
	}

	// Where the volumes go.
	destination struct {
		app         domain.App
		env         domain.Environment
		target      domain.Target
		projectName string
	}
)

// Room taken by a file or a folder besides its content, at least a block on most disks.
const entryOverhead = 4 << 10

func (Command) Name_() string        { return "deployment.command.restore_volumes" }
func (c Command) ResourceID() string { return c.ID }

func Handler(
	restores domain.RestoresReader,
	restoresWriter domain.RestoresWriter,
	backups domain.BackupsReader,
	apps domain.AppsReader,
	targets domain.TargetsReader,
	files domain.BackupFiles,
	provider domain.Provider,
	runner *backup_volumes.Runner,
	options Options,
	logger log.Logger,
) bus.RequestHandler[bus.UnitType, Command] {
	h := &handler{restores, restoresWriter, backups, apps, targets, files, provider, runner, options, logger}

	return func(ctx context.Context, cmd Command) (bus.UnitType, error) {
		restore, err := restores.GetByID(ctx, domain.RestoreID(cmd.ID))

		if err != nil {
			if errors.Is(err, apperr.ErrNotFound) {
				return bus.Unit, nil
			}

			return bus.Unit, err
		}

		if restore.IsFinished() {
			return bus.Unit, nil
		}

		return bus.Unit, h.run(ctx, restore)
	}
}

func (h *handler) run(ctx context.Context, restore domain.Restore) error {
	id := restore.ID()
	// By this restore before checkship was cut off, or by the one before it
	left := leftover{dirty: restore.Outcome() == domain.RestoreOutcomeStopped, stopped: restore.Stopped()}
	previous, err := h.restores.GetLatest(ctx, restore.App(), restore.Environment(), id)

	if err != nil && !errors.Is(err, apperr.ErrNotFound) {
		return err
	}

	fromPrevious := err == nil && previous.IsFinished() && previous.Outcome() == domain.RestoreOutcomeStopped

	if fromPrevious {
		left.dirty = true
		left.touched = previous.Restored()
		left.stopped = union(left.stopped, previous.Stopped())
	}

	if err = h.update(ctx, id, func(r *domain.Restore) {
		r.Started()
		r.AtStep(domain.RestoreStepChecking)

		if !fromPrevious {
			return
		}

		// Kept here too: this restore may fail before it gets to them
		if len(left.stopped) > len(r.Stopped()) {
			r.StopsContainers(left.stopped)
		}

		if snapshot, isSet := previous.Snapshot().TryGet(); isSet && !r.Snapshot().HasValue() {
			r.SavesIn(snapshot)
		}

		left.inherited = r.Snapshot() == previous.Snapshot()
	}); err != nil {
		return err
	}

	result, dest, err := h.restore(ctx, restore, left)

	if err == nil {
		return h.update(ctx, id, func(r *domain.Restore) { r.Succeeded(result.Restored, result.NotRunning...) })
	}

	h.logger.Errorw("restore failed", "restore", id, "backup", restore.Backup(), "app", restore.App(), "environment", restore.Environment(), "error", err)

	var (
		outcome domain.RestoreOutcome
		touched []string
	)

	if !left.dirty && len(result.Touched) == 0 {
		result.NotRunning = h.startAgain(ctx, id, dest, result.NotRunning)
	}

	if left.dirty || len(result.Touched) > 0 {
		outcome = domain.RestoreOutcomeStopped
		touched = union(left.touched, result.Touched)

		if back, backErr := h.putBack(ctx, id, dest, touched, left); backErr == nil {
			outcome, touched = domain.RestoreOutcomePutBack, nil
			result.NotRunning = back.NotRunning
		} else {
			h.logger.Errorw("the safety backup could not be put back, the application stays stopped", "restore", id, "error", backErr)
		}
	}

	return h.update(ctx, id, func(r *domain.Restore) { r.Failed(err, outcome, touched, result.NotRunning...) })
}

func (h *handler) restore(ctx context.Context, restore domain.Restore, left leftover) (result domain.RestoreVolumesResult, dest destination, err error) {
	if dest, err = h.destination(ctx, restore); err != nil {
		return result, dest, err
	}

	// A safety backup that was cut off left the containers stopped: it comes before all that can fail
	if err = h.resumeSnapshot(ctx, restore, left.dirty); err != nil {
		return result, dest, err
	}

	backup, err := h.backups.GetByID(ctx, restore.Backup())

	if err != nil {
		return result, dest, err
	}

	made, err := backup.Restorable()

	if err != nil {
		return result, dest, err
	}

	// Without them the application would start on volumes that are half empty
	for _, key := range left.touched {
		if !restores(restore, made, key) {
			return result, dest, domain.ErrVolumesHalfReplaced
		}
	}

	archive, err := h.open(ctx, backup)

	if err != nil {
		return result, dest, err
	}

	defer archive.Close()

	// What is there now is not worth saving once it is half replaced
	if restore.SnapshotFirst() && !left.dirty {
		if err = h.takeSnapshot(ctx, dest, restore); err != nil {
			return result, dest, err // Never replace data that could not be saved first
		}
	}

	result, err = h.provider.RestoreVolumes(ctx, dest.target, dest.app.ID(), dest.env, domain.RestoreVolumesOptions{
		ProjectName: dest.projectName,
		Volumes:     restore.Volumes(),
		HelperImage: h.options.BackupHelperImage(),
		Dirty:       left.dirty,
		Sizes:       sizes(made),
		OnStep: func(step domain.RestoreStep) error {
			return h.update(ctx, restore.ID(), func(r *domain.Restore) { r.AtStep(step) })
		},
		Interruptible: h.interruptible(ctx, restore.ID(), left.stopped),
	}, archive)

	return result, dest, err
}

func (h *handler) destination(ctx context.Context, restore domain.Restore) (dest destination, err error) {
	dest.env = restore.Environment()

	if dest.app, err = h.apps.GetByID(ctx, restore.App()); err != nil {
		return dest, err
	}

	// The environment may have moved since the request: restore where it runs now.
	if dest.target, err = h.targets.GetByID(ctx, dest.app.Config(dest.env).Target()); err != nil {
		return dest, err
	}

	dest.projectName, err = dest.app.ProjectName(dest.env)

	return dest, err
}

// Opens the archive of a backup once it is known to be the one that was made. An uploaded one was
// written by someone else: all of it is checked again before anything is touched.
func (h *handler) open(ctx context.Context, backup domain.Backup) (io.ReadSeekCloser, error) {
	archive, err := h.files.OpenVerified(ctx, backup)

	if err != nil || backup.Trigger() != domain.BackupTriggerUpload {
		return archive, err
	}

	if _, _, err = volumearchive.Check(archive, volumearchive.UploadLimits(h.options.BackupsMaxUploadSize())); err == nil {
		_, err = archive.Seek(0, io.SeekStart)
	}

	if err != nil {
		archive.Close()
		return nil, err
	}

	return archive, nil
}

func (h *handler) interruptible(ctx context.Context, id domain.RestoreID, stopped []string) domain.Interruptible {
	return domain.Interruptible{
		Owner:   string(id),
		Stopped: stopped,
		OnStop: func(ids []string) error {
			return h.update(ctx, id, func(r *domain.Restore) { r.StopsContainers(ids) })
		},
	}
}

// Finishes the safety backup of a run that was cut off.
func (h *handler) resumeSnapshot(ctx context.Context, restore domain.Restore, dirty bool) error {
	id, isSet := restore.Snapshot().TryGet()

	if !isSet || dirty {
		return nil
	}

	snapshot, err := h.backups.GetByID(ctx, id)

	if err != nil {
		if errors.Is(err, apperr.ErrNotFound) {
			return nil // Cut off before it was even created
		}

		return err
	}

	if snapshot.Status() == domain.BackupStatusSucceeded {
		return nil
	}

	if snapshot.Status() == domain.BackupStatusFailed {
		if err = snapshot.Retry(true); err != nil {
			return err
		}
	}

	return h.runSnapshot(ctx, restore.ID(), snapshot)
}

// Backs up what the destination has now, unless there is nothing to save (an environment that was never
// deployed). A restore that comes back after it was cut off keeps the safety backup it already has:
// a new one would hold what is half replaced.
func (h *handler) takeSnapshot(ctx context.Context, dest destination, restore domain.Restore) error {
	if id, isSet := restore.Snapshot().TryGet(); isSet {
		if _, err := h.backups.GetByID(ctx, id); !errors.Is(err, apperr.ErrNotFound) {
			return err // Done just before
		}
	}

	existing, _, err := h.provider.Volumes(ctx, dest.target, dest.app.ID(), dest.env)

	if err != nil {
		return err
	}

	// Only the volumes this restore replaces, if they exist yet
	var keys []string

	for _, v := range existing {
		if len(restore.Volumes()) == 0 || slices.Contains(restore.Volumes(), v.Key) {
			keys = append(keys, v.Key)
		}
	}

	if len(keys) == 0 {
		return nil
	}

	snapshot, err := domain.NewBackup(dest.app, dest.env, domain.BackupTriggerBeforeRestore, keys, true, restore.Requested().By())

	if err != nil {
		return err
	}

	if err = h.update(ctx, restore.ID(), func(r *domain.Restore) { r.SavesIn(snapshot.ID()) }); err != nil {
		return err
	}

	return h.runSnapshot(ctx, restore.ID(), snapshot)
}

func (h *handler) runSnapshot(ctx context.Context, id domain.RestoreID, snapshot domain.Backup) error {
	if err := h.update(ctx, id, func(r *domain.Restore) { r.AtStep(domain.RestoreStepSaving) }); err != nil {
		return err
	}

	_, err := h.runner.Run(ctx, snapshot)

	return err
}

func (h *handler) startAgain(ctx context.Context, id domain.RestoreID, dest destination, notRunning []string) []string {
	restore, err := h.restores.GetByID(ctx, id)

	if err != nil || len(restore.Stopped()) == 0 || dest.projectName == "" {
		return notRunning
	}

	failed, err := h.provider.StartContainers(ctx, dest.target, restore.Stopped())

	if err == nil {
		err = h.update(ctx, id, func(r *domain.Restore) { r.StopsContainers(nil) })
	}

	if err != nil {
		h.logger.Errorw("could not start the containers stopped for a restore", "restore", id, "error", err)
	}

	return failed
}

var errNoSnapshot = errors.New("there is no safety backup")

// Puts the safety backup back in the volumes a failed restore had started to replace, then starts the
// application.
func (h *handler) putBack(ctx context.Context, id domain.RestoreID, dest destination, touched []string, left leftover) (result domain.RestoreVolumesResult, err error) {
	restore, err := h.restores.GetByID(ctx, id) // With what this run recorded

	if err != nil {
		return result, err
	}

	snapshotID, isSet := restore.Snapshot().TryGet()

	if !isSet || dest.projectName == "" {
		return result, errNoSnapshot
	}

	snapshot, err := h.backups.GetByID(ctx, snapshotID)

	if err != nil {
		return result, err
	}

	saved, err := snapshot.Restorable()

	if err != nil {
		return result, err
	}

	// After a cut-off run nobody knows which ones were touched: put them all back
	var keys []string

	for _, v := range saved.Volumes {
		if left.dirty || slices.Contains(touched, v.Key) {
			keys = append(keys, v.Key)
		}
	}

	if len(keys) == 0 {
		return result, errNoSnapshot
	}

	if left.inherited && slices.ContainsFunc(touched, func(key string) bool { return !slices.Contains(keys, key) }) {
		return result, domain.ErrVolumesHalfReplaced
	}

	if err = h.update(ctx, id, func(r *domain.Restore) { r.AtStep(domain.RestoreStepPuttingBack) }); err != nil {
		return result, err
	}

	archive, err := h.files.OpenVerified(ctx, snapshot)

	if err != nil {
		return result, err
	}

	defer archive.Close()

	return h.provider.RestoreVolumes(ctx, dest.target, dest.app.ID(), dest.env, domain.RestoreVolumesOptions{
		ProjectName:   dest.projectName,
		Volumes:       keys,
		HelperImage:   h.options.BackupHelperImage(),
		Dirty:         true,
		Interruptible: h.interruptible(ctx, id, restore.Stopped()),
	}, archive)
}

// Changes the restore as it is stored now, so each write only carries what happens at that point.
func (h *handler) update(ctx context.Context, id domain.RestoreID, change func(*domain.Restore)) error {
	restore, err := h.restores.GetByID(ctx, id)

	if err != nil {
		return err
	}

	change(&restore)

	return h.writer.Write(ctx, &restore)
}

func restores(restore domain.Restore, made domain.BackupResult, key string) bool {
	return slices.ContainsFunc(made.Volumes, func(v volumearchive.VolumeStats) bool { return v.Key == key }) &&
		(len(restore.Volumes()) == 0 || slices.Contains(restore.Volumes(), key))
}

func sizes(made domain.BackupResult) map[string]int64 {
	result := make(map[string]int64, len(made.Volumes))

	for _, v := range made.Volumes {
		result[v.Key] = v.Size + int64(v.Files)*entryOverhead
	}

	return result
}

func union(a, b []string) []string {
	result := slices.Clone(a)

	for _, v := range b {
		if !slices.Contains(result, v) {
			result = append(result, v)
		}
	}

	return result
}
