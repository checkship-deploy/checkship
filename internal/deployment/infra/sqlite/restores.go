package sqlite

import (
	"context"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/event"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite/builder"
)

type (
	RestoresStore interface {
		domain.RestoresReader
		domain.RestoresWriter
	}

	restoresStore struct {
		db *sqlite.Database
	}
)

func NewRestoresStore(db *sqlite.Database) RestoresStore {
	return &restoresStore{db}
}

const restoreColumns = `
	id
	,backup_id
	,app_id
	,environment
	,target_id
	,volumes
	,snapshot_first
	,status
	,restored
	,snapshot_id
	,error_code
	,requested_at
	,requested_by
	,finished_at
	,stopped
	,outcome`

func (s *restoresStore) GetByBackup(ctx context.Context, id domain.BackupID) ([]domain.Restore, error) {
	return builder.
		Query[domain.Restore]("SELECT"+restoreColumns+" FROM backup_restores WHERE backup_id = ? ORDER BY requested_at DESC", id).
		All(s.db, ctx, domain.RestoreFrom)
}

func (s *restoresStore) GetByID(ctx context.Context, id domain.RestoreID) (domain.Restore, error) {
	return builder.
		Query[domain.Restore]("SELECT"+restoreColumns+" FROM backup_restores WHERE id = ?", id).
		One(s.db, ctx, domain.RestoreFrom)
}

func (s *restoresStore) GetLatest(ctx context.Context, app domain.AppID, env domain.Environment, except domain.RestoreID) (domain.Restore, error) {
	return builder.
		Query[domain.Restore]("SELECT"+restoreColumns+` FROM backup_restores
		WHERE app_id = ? AND environment = ? AND id <> ?
		ORDER BY requested_at DESC LIMIT 1`, app, env, except).
		One(s.db, ctx, domain.RestoreFrom)
}

func (s *restoresStore) IsInUse(ctx context.Context, id domain.BackupID) (bool, error) {
	return builder.
		Query[bool](`SELECT EXISTS (
			SELECT 1 FROM backup_restores
			WHERE status IN ('pending', 'running') AND (backup_id = ? OR snapshot_id = ?)
		)`, id, id).
		Extract(s.db, ctx)
}

func (s *restoresStore) Write(ctx context.Context, restores ...*domain.Restore) error {
	return sqlite.WriteAndDispatch(s.db, ctx, restores, func(ctx context.Context, e event.Event) error {
		switch evt := e.(type) {
		case domain.RestoreRequested:
			return builder.
				Insert("backup_restores", builder.Values{
					"id":             evt.ID,
					"backup_id":      evt.Backup,
					"app_id":         evt.App,
					"environment":    evt.Environment,
					"target_id":      evt.Target,
					"volumes":        evt.Volumes,
					"snapshot_first": evt.SnapshotFirst,
					"status":         domain.RestoreStatusPending,
					"requested_at":   evt.Requested.At(),
					"requested_by":   evt.Requested.By(),
				}).
				Exec(s.db, ctx)
		case domain.RestoreStarted:
			return builder.
				Update("backup_restores", builder.Values{
					"status":     domain.RestoreStatusRunning,
					"started_at": evt.StartedAt,
				}).
				F("WHERE id = ?", evt.ID).
				Exec(s.db, ctx)
		case domain.RestoreStepped:
			values := builder.Values{"step": evt.Step}

			if evt.Outcome != "" {
				values["outcome"] = evt.Outcome
			}

			return builder.
				Update("backup_restores", values).
				F("WHERE id = ?", evt.ID).
				Exec(s.db, ctx)
		case domain.RestoreSnapshotChosen:
			return builder.
				Update("backup_restores", builder.Values{"snapshot_id": evt.Snapshot}).
				F("WHERE id = ?", evt.ID).
				Exec(s.db, ctx)
		case domain.RestoreContainersStopped:
			return builder.
				Update("backup_restores", builder.Values{"stopped": domain.VolumeKeys(evt.Containers)}).
				F("WHERE id = ?", evt.ID).
				Exec(s.db, ctx)
		case domain.RestoreSucceeded:
			return builder.
				Update("backup_restores", builder.Values{
					"status":      domain.RestoreStatusSucceeded,
					"restored":    evt.Restored,
					"outcome":     nil,
					"not_running": domain.VolumeKeys(evt.NotRunning),
					"finished_at": evt.FinishedAt,
				}).
				F("WHERE id = ?", evt.ID).
				Exec(s.db, ctx)
		case domain.RestoreFailed:
			return builder.
				Update("backup_restores", builder.Values{
					"status":      domain.RestoreStatusFailed,
					"error_code":  evt.ErrorCode,
					"outcome":     evt.Outcome,
					"restored":    evt.Touched,
					"not_running": domain.VolumeKeys(evt.NotRunning),
					"finished_at": evt.FinishedAt,
				}).
				F("WHERE id = ?", evt.ID).
				Exec(s.db, ctx)
		default:
			return nil
		}
	})
}
