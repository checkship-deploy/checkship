package sqlite

import (
	"context"
	"errors"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/event"
	"github.com/checkship-deploy/checkship/pkg/monad"
	"github.com/checkship-deploy/checkship/pkg/storage"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite/builder"
)

type (
	BackupStorageStore interface {
		domain.BackupStorageReader
		domain.BackupStorageWriter
	}

	backupStorageStore struct {
		db *sqlite.Database
	}
)

func NewBackupStorageStore(db *sqlite.Database) BackupStorageStore {
	return &backupStorageStore{db}
}

func (s *backupStorageStore) Get(ctx context.Context) (domain.BackupStorage, error) {
	settings, err := builder.
		Query[domain.BackupStorage](`
		SELECT
			mode
			,target_id
			,endpoint
			,use_ssl
			,path_style
			,region
			,bucket
			,prefix
			,access_key
			,secret_key
			,keep_local
			,status
			,error_code
			,version
		FROM backup_storage
		WHERE id = 1`).
		One(s.db, ctx, domain.BackupStorageFrom)

	if errors.Is(err, apperr.ErrNotFound) {
		return domain.DefaultBackupStorage(), nil
	}

	return settings, err
}

func (s *backupStorageStore) GetAccess(ctx context.Context, id domain.StorageID) (domain.BackupStorageAccess, error) {
	return builder.
		Query[domain.BackupStorageAccess](`
		SELECT endpoint, use_ssl, path_style, region, bucket, prefix, access_key, secret_key
		FROM backup_storages
		WHERE id = ?`, id).
		One(s.db, ctx, func(scanner storage.Scanner) (a domain.BackupStorageAccess, err error) {
			var secret string

			err = scanner.Scan(&a.Endpoint, &a.UseSSL, &a.PathStyle, &a.Region, &a.Bucket, &a.Prefix, &a.AccessKey, &secret)
			a.SecretKey = storage.SecretString(secret)

			return a, err
		})
}

func (s *backupStorageStore) GetFormer(ctx context.Context) ([]domain.FormerStorage, error) {
	settings, err := s.Get(ctx)

	if err != nil {
		return nil, err
	}

	return builder.
		Query[domain.FormerStorage](`
		SELECT
			id
			,mode
			,target_id
			,(SELECT COUNT(*) FROM backups WHERE backups.storage_id = backup_storages.id AND backups.stored_copy = 1)
			,error_code
		FROM backup_storages
		WHERE id <> ?
		ORDER BY id`, settings.ID()).
		All(s.db, ctx, func(scanner storage.Scanner) (f domain.FormerStorage, err error) {
			var target monad.Maybe[string]

			err = scanner.Scan(&f.ID, &f.Mode, &target, &f.Copies, &f.ErrorCode)

			if id, isSet := target.TryGet(); isSet {
				f.Target.Set(domain.TargetID(id))
			}

			return f, err
		})
}

func (s *backupStorageStore) GetProblem(ctx context.Context, id domain.StorageID) (monad.Maybe[string], error) {
	return builder.
		Query[monad.Maybe[string]]("SELECT (SELECT error_code FROM backup_storages WHERE id = ?)", id).
		Extract(s.db, ctx)
}

func (s *backupStorageStore) SetProblem(ctx context.Context, id domain.StorageID, problem error) error {
	var code monad.Maybe[string]

	if problem != nil {
		code.Set(domain.ErrorCode(problem))
	}

	return s.db.InTransaction(ctx, func(ctx context.Context) error {
		if before, err := s.GetProblem(ctx, id); err != nil || before == code {
			return err
		}

		if err := builder.
			Command("UPDATE backup_storages SET error_code = ? WHERE id = ?", code, id).
			Exec(s.db, ctx); err != nil {
			return err
		}

		return s.db.Notify(ctx, domain.BackupStorageProblemChanged{ID: id, ErrorCode: code})
	})
}

func (s *backupStorageStore) Forget(ctx context.Context, id domain.StorageID) error {
	return builder.
		Command("DELETE FROM backup_storages WHERE id = ?", id).
		Exec(s.db, ctx)
}

func (s *backupStorageStore) Write(ctx context.Context, settings ...*domain.BackupStorage) error {
	return sqlite.WriteAndDispatch(s.db, ctx, settings, func(ctx context.Context, e event.Event) error {
		evt, ok := e.(domain.BackupStorageChanged)

		if !ok {
			return nil
		}

		if evt.Mode != domain.BackupStorageLocal {
			// The access to the storage used before stays as it is: it may still have copies
			err := builder.
				Command(`INSERT INTO backup_storages (id, mode, target_id, endpoint, use_ssl, path_style, region, bucket, prefix, access_key, secret_key, error_code)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT(id) DO UPDATE SET
					endpoint = excluded.endpoint
					,use_ssl = excluded.use_ssl
					,path_style = excluded.path_style
					,region = excluded.region
					,bucket = excluded.bucket
					,prefix = excluded.prefix
					,access_key = excluded.access_key
					,secret_key = excluded.secret_key
					,error_code = excluded.error_code`,
					evt.StorageID(), evt.Mode, evt.Target, evt.Access.Endpoint, evt.Access.UseSSL, evt.Access.PathStyle,
					evt.Access.Region, evt.Access.Bucket, evt.Access.Prefix, evt.Access.AccessKey,
					string(evt.Access.SecretKey), evt.ErrorCode).
				Exec(s.db, ctx)

			if err != nil {
				return err
			}
		}

		return builder.
			Command(`INSERT INTO backup_storage (id, mode, target_id, endpoint, use_ssl, path_style, region, bucket, prefix, access_key, secret_key, keep_local, status, error_code, version)
				VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT(id) DO UPDATE SET
					mode = excluded.mode
					,target_id = excluded.target_id
					,endpoint = excluded.endpoint
					,use_ssl = excluded.use_ssl
					,path_style = excluded.path_style
					,region = excluded.region
					,bucket = excluded.bucket
					,prefix = excluded.prefix
					,access_key = excluded.access_key
					,secret_key = excluded.secret_key
					,keep_local = excluded.keep_local
					,status = excluded.status
					,error_code = excluded.error_code
					,version = excluded.version`,
				evt.Mode, evt.Target, evt.Access.Endpoint, evt.Access.UseSSL, evt.Access.PathStyle,
				evt.Access.Region, evt.Access.Bucket, evt.Access.Prefix, evt.Access.AccessKey,
				string(evt.Access.SecretKey), evt.KeepLocal, evt.Status, evt.ErrorCode, evt.Version).
			Exec(s.db, ctx)
	})
}
