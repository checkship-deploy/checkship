package update_backup_storage_test

import (
	"context"
	"errors"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/update_backup_storage"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	deploymentsqlite "github.com/checkship-deploy/checkship/internal/deployment/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/must"
)

type checker struct {
	err  error
	seen []domain.BackupStorageAccess
}

func (c *checker) Check(_ context.Context, access domain.BackupStorageAccess) error {
	c.seen = append(c.seen, access)
	return c.err
}

func Test_TestStorage(t *testing.T) {
	user := authfixture.User()
	ctx := fixture.PrepareDatabase(t, fixture.WithUsers(&user))
	store := deploymentsqlite.NewBackupStorageStore(ctx.DB)
	settings := must.Panic(store.Get(ctx.Context))
	settings.UseExternal(domain.BackupStorageAccess{Endpoint: "s3.example.test", Bucket: "backups", AccessKey: "key", SecretKey: "saved"})
	assert.Nil(t, store.Write(ctx.Context, &settings))

	test := func(c *checker, accessKey, secret string) error {
		_, err := update_backup_storage.TestHandler(store, c)(ctx.Context, update_backup_storage.TestCommand{
			External: update_backup_storage.ExternalBody{Endpoint: "s3.example.test", Bucket: "other", AccessKey: accessKey, SecretKey: secret},
		})
		return err
	}

	t.Run("should use the saved secret when it was not typed again", func(t *testing.T) {
		c := &checker{}
		assert.Nil(t, test(c, "key", ""))
		assert.Equal(t, "saved", string(c.seen[0].SecretKey))
		assert.Equal(t, "other", c.seen[0].Bucket)
	})

	t.Run("should check the address of a pasted URL without its scheme and path", func(t *testing.T) {
		c := &checker{}
		_, err := update_backup_storage.TestHandler(store, c)(ctx.Context, update_backup_storage.TestCommand{
			External: update_backup_storage.ExternalBody{Endpoint: " https://s3.example.test:9000/other/", Bucket: "other", AccessKey: "key", SecretKey: "new"},
		})
		assert.Nil(t, err)
		assert.Equal(t, "s3.example.test:9000", c.seen[0].Endpoint)
	})

	t.Run("should ask for the secret of another key", func(t *testing.T) {
		c := &checker{}
		assert.NotNil(t, test(c, "other-key", ""))
		assert.HasLength(t, 0, c.seen)
	})

	t.Run("should keep the reason the check gives", func(t *testing.T) {
		assert.ErrorIs(t, domain.ErrStorageCredentials, test(&checker{err: domain.ErrStorageCredentials}, "key", "new"))
		assert.ErrorIs(t, domain.ErrStorageUnreachable, test(&checker{err: errors.New("dial tcp")}, "key", "new"))
	})
}
