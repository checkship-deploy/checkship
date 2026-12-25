package backupstore_test

import (
	"context"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/infra/backupstore"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

// The few S3 calls checkship makes.
type s3 struct {
	bucketError string // Code of the answer about the bucket
	putError    string
	keeps       int // Bytes of an object that are kept, all if negative
	object      []byte
}

func (s *s3) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	refuse := func(code string) {
		w.Header().Set("Content-Type", "application/xml")
		w.WriteHeader(http.StatusForbidden)
		_, _ = io.WriteString(w, "<Error><Code>"+code+"</Code><Message>no</Message><Resource>secret-address</Resource></Error>")
	}

	isBucket := strings.Trim(r.URL.Path, "/") == "backups"

	switch {
	case isBucket && s.bucketError != "":
		refuse(s.bucketError)
	case isBucket:
		w.WriteHeader(http.StatusOK)
	case r.Method == http.MethodPut && s.putError != "":
		refuse(s.putError)
	case r.Method == http.MethodPut:
		_, _ = io.Copy(io.Discard, r.Body)
		size, err := strconv.Atoi(r.Header.Get("X-Amz-Decoded-Content-Length"))
		if err != nil {
			size = int(r.ContentLength)
		}
		if s.keeps >= 0 {
			size = min(size, s.keeps)
		}
		s.object = []byte(strings.Repeat("x", size))
		w.Header().Set("ETag", `"a"`)
	case r.Method == http.MethodDelete:
		w.WriteHeader(http.StatusNoContent)
	default:
		w.Header().Set("ETag", `"a"`)
		w.Header().Set("Last-Modified", "Mon, 02 Jan 2006 15:04:05 GMT")
		w.Header().Set("Content-Length", strconv.Itoa(len(s.object)))
		if r.Method == http.MethodGet {
			_, _ = w.Write(s.object)
		}
	}
}

type settings struct {
	domain.BackupStorageReader
	access domain.BackupStorageAccess
}

func (s settings) Get(context.Context) (domain.BackupStorage, error) {
	storage := domain.DefaultBackupStorage()
	storage.UseExternal(s.access)
	return storage, nil
}

func Test_S3(t *testing.T) {
	ctx := context.Background()

	serve := func(t *testing.T, s *s3, tls bool) domain.BackupStorageAccess {
		server := httptest.NewUnstartedServer(s)
		server.Config.ErrorLog = log.New(io.Discard, "", 0)
		if tls {
			server.StartTLS()
		} else {
			server.Start()
		}
		t.Cleanup(server.Close)
		_, host, _ := strings.Cut(server.URL, "://")
		return domain.BackupStorageAccess{Endpoint: host, UseSSL: tls, PathStyle: true, Region: "us-east-1", Bucket: "backups", AccessKey: "key", SecretKey: "secret"}
	}

	t.Run("should refuse an upload that the storage did not keep whole", func(t *testing.T) {
		access := serve(t, &s3{keeps: 3}, false)
		current, err := backupstore.NewRemotes(settings{access: access}).Current(ctx)
		assert.Nil(t, err)

		err = current.Remote.Put(ctx, "app/backup.tar.gz", strings.NewReader("archive"), 7)
		assert.ErrorIs(t, domain.ErrStorageIncomplete, err)
	})

	t.Run("should accept one that it kept", func(t *testing.T) {
		access := serve(t, &s3{keeps: -1}, false)
		current, err := backupstore.NewRemotes(settings{access: access}).Current(ctx)
		assert.Nil(t, err)
		assert.Nil(t, current.Remote.Put(ctx, "app/backup.tar.gz", strings.NewReader("archive"), 7))
	})

	t.Run("should say which step failed, in a code that holds no address", func(t *testing.T) {
		gone := serve(t, &s3{}, false)
		gone.Endpoint = "127.0.0.1:1"

		for name, c := range map[string]struct {
			access   domain.BackupStorageAccess
			expected error
		}{
			"no answer":        {gone, domain.ErrStorageUnreachable},
			"certificate":      {serve(t, &s3{keeps: -1}, true), domain.ErrStorageCertificate},
			"wrong keys":       {serve(t, &s3{bucketError: "InvalidAccessKeyId"}, false), domain.ErrStorageCredentials},
			"wrong secret":     {serve(t, &s3{bucketError: "SignatureDoesNotMatch"}, false), domain.ErrStorageCredentials},
			"no right":         {serve(t, &s3{bucketError: "AccessDenied"}, false), domain.ErrStorageBucket},
			"read-only":        {serve(t, &s3{putError: "AccessDenied"}, false), domain.ErrStorageReadWrite},
			"other bytes back": {serve(t, &s3{keeps: -1}, false), domain.ErrStorageReadWrite},
		} {
			err := backupstore.NewChecker().Check(ctx, c.access)
			assert.ErrorIs(t, c.expected, err, name)
			assert.Equal(t, c.expected.Error(), domain.ErrorCode(err), name)
		}
	})
}
