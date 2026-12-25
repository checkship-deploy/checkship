-- Every storage that holds archives, the one in use and those used before, so a backup can still be
-- opened, moved or deleted after the settings changed.
CREATE TABLE backup_storages (
    id TEXT NOT NULL
    ,mode TEXT NOT NULL
    ,target_id TEXT NULL
    ,endpoint TEXT NOT NULL
    ,use_ssl INTEGER NOT NULL
    ,path_style INTEGER NOT NULL
    ,region TEXT NOT NULL
    ,bucket TEXT NOT NULL
    ,prefix TEXT NOT NULL
    ,access_key TEXT NOT NULL
    ,secret_key TEXT NOT NULL
    ,error_code TEXT NULL
    ,CONSTRAINT pk_backup_storages PRIMARY KEY(id)
);

-- The same ID as domain.BackupStorage.ID
INSERT INTO backup_storages (id, mode, target_id, endpoint, use_ssl, path_style, region, bucket, prefix, access_key, secret_key)
SELECT
    CASE mode WHEN 'builtin' THEN 'builtin:' || target_id ELSE 'external:' || endpoint || '/' || bucket || '/' || TRIM(prefix, '/') END
    ,mode, target_id, endpoint, use_ssl, path_style, region, bucket, prefix, access_key, secret_key
FROM backup_storage
WHERE mode <> 'local';

ALTER TABLE backups ADD COLUMN storage_id TEXT NULL;
ALTER TABLE backups ADD COLUMN step TEXT NULL;
ALTER TABLE backups ADD COLUMN started_at DATETIME NULL;
-- Containers stopped for the copy: checkship starts them again if it was cut off meanwhile
ALTER TABLE backups ADD COLUMN stopped TEXT NOT NULL DEFAULT '[]';
ALTER TABLE backups ADD COLUMN not_running TEXT NOT NULL DEFAULT '[]';

UPDATE backups SET storage_id = (SELECT id FROM backup_storages) WHERE stored_copy = 1;

ALTER TABLE backup_restores ADD COLUMN step TEXT NULL;
ALTER TABLE backup_restores ADD COLUMN started_at DATETIME NULL;
ALTER TABLE backup_restores ADD COLUMN stopped TEXT NOT NULL DEFAULT '[]';
ALTER TABLE backup_restores ADD COLUMN not_running TEXT NOT NULL DEFAULT '[]';
-- After a failure: put_back (the safety backup is back) or stopped (the application is kept stopped)
ALTER TABLE backup_restores ADD COLUMN outcome TEXT NULL;

-- Cancelling their job used to leave these waiting for ever
UPDATE backups SET status = 'failed', error_code = 'cancelled', finished_at = requested_at
WHERE status = 'pending' AND reason = 'manual'
    AND NOT EXISTS (SELECT 1 FROM scheduled_jobs WHERE scheduled_jobs.resource_id = backups.id);
UPDATE backup_restores SET status = 'failed', error_code = 'cancelled', finished_at = requested_at
WHERE status = 'pending'
    AND NOT EXISTS (SELECT 1 FROM scheduled_jobs WHERE scheduled_jobs.resource_id = backup_restores.id);
