package sqlite_test

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	authsqlite "github.com/checkship-deploy/checkship/internal/auth/infra/sqlite"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	deployment "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus/spy"
	scheduler "github.com/checkship-deploy/checkship/pkg/bus/sqlite"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
)

// An installation from before, with backups in its built-in or external storage.
func Test_HardenBackupsMigration(t *testing.T) {
	for name, c := range map[string]struct {
		values   string
		expected func() domain.StorageID
	}{
		"built-in": {
			`'builtin', 'target1', 'checkship-storage:7070', 0, 1, 'us-east-1', 'checkship-backups', '', 'key', 'secret'`,
			func() domain.StorageID { return "builtin:target1" },
		},
		"external": {
			`'external', NULL, 's3.example.com', 1, 0, 'eu', 'b', '/checkship/', 'key', 'secret'`,
			func() domain.StorageID {
				s := domain.DefaultBackupStorage()
				s.UseExternal(domain.BackupStorageAccess{Endpoint: "s3.example.com", Bucket: "b", Prefix: "/checkship/", AccessKey: "key", SecretKey: "secret"})
				return s.ID()
			},
		},
	} {
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			before := t.TempDir()
			for _, f := range must.Panic(os.ReadDir("migrations")) {
				if !strings.Contains(f.Name(), "harden_backups") {
					assert.Nil(t, os.WriteFile(filepath.Join(before, f.Name()), must.Panic(os.ReadFile(filepath.Join("migrations", f.Name()))), 0o600))
				}
			}

			db := must.Panic(sqlite.Open("file:"+filepath.Join(t.TempDir(), "test.db")+"?_foreign_keys=no&_txlock=immediate", must.Panic(log.NewLogger()), spy.NewDispatcher()))
			t.Cleanup(func() { db.Close() })
			assert.Nil(t, db.Migrate(scheduler.Migrations, authsqlite.Migrations, sqlite.NewMigrationsModule("deployment", ".", os.DirFS(before))))

			user := authfixture.User()
			assert.Nil(t, authsqlite.NewUsersStore(db).Write(ctx, &user))
			run := func(query string, args ...any) {
				_, err := db.ExecContext(ctx, query, args...)
				assert.Nil(t, err)
			}
			run(`INSERT INTO backup_storage (id, mode, target_id, endpoint, use_ssl, path_style, region, bucket, prefix, access_key, secret_key, keep_local, status, version)
				VALUES (1, ` + c.values + `, 0, 'ready', '2026-11-01 10:00:00+00:00')`)
			for _, b := range [][]any{{"stored", "succeeded", 1}, {"here", "succeeded", 0}, {"stuck", "pending", 0}, {"queued", "pending", 0}} {
				run(`INSERT INTO backups (id, app_id, app_name, environment, target_id, reason, status, stop_containers, volumes, local_copy, stored_copy, requested_at, requested_by)
					VALUES (?, 'app1', 'blog', 'production', 'target1', 'manual', ?, 1, '[]', 0, ?, '2026-11-01 10:00:00+00:00', ?)`, append(b, string(user.ID()))...)
			}
			run(`INSERT INTO scheduled_jobs (id, resource_id, [group], message_name, message_data, queued_at, not_before, policy, retrieved)
				VALUES ('job', 'queued', 'g', 'deployment.command.backup_volumes', '{}', '2026-11-01', '2026-11-01', 0, 0)`)

			assert.Nil(t, db.Migrate(deployment.Migrations))

			backups := deployment.NewBackupsStore(db)
			get := func(id domain.BackupID) *domain.Backup {
				b, err := backups.GetByID(ctx, id)
				assert.Nil(t, err)
				return &b
			}
			assert.Equal(t, c.expected(), get("stored").Storage())
			assert.Equal(t, domain.StorageID(""), get("here").Storage())
			assert.Equal(t, "cancelled", get("stuck").ErrorCode().MustGet())
			assert.Equal(t, domain.BackupStatusPending, get("queued").Status())

			settings := deployment.NewBackupStorageStore(db)
			current := must.Panic(settings.Get(ctx))
			assert.Equal(t, c.expected(), current.ID())
			assert.Equal(t, "secret", string(must.Panic(settings.GetAccess(ctx, current.ID())).SecretKey))
			assert.HasLength(t, 0, must.Panic(settings.GetFormer(ctx)))
		})
	}
}
