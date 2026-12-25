package serve

import (
	"bytes"
	"context"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/checkship-deploy/checkship/internal/deployment/app/request_backup"
	"github.com/checkship-deploy/checkship/internal/deployment/app/upload_backup"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/must"
)

type uploadOptions struct {
	testOptions
	max int64
}

func (o uploadOptions) BackupsMaxUploadSize() int64 { return o.max }

func Test_UploadBackup(t *testing.T) {
	// Go keeps larger files in the temporary folder
	arrange := func(t *testing.T, max int64) (*device, *[]string) {
		s := authServer(t)
		s.options = uploadOptions{max: max}
		tmp := t.TempDir()
		t.Setenv("TMPDIR", tmp)
		var during []string
		bus.Register(s.bus.(bus.Bus), func(_ context.Context, cmd upload_backup.Command) (string, error) {
			for _, f := range must.Panic(os.ReadDir(tmp)) {
				during = append(during, f.Name())
			}
			return "", upload_backup.ErrArchiveTooLarge
		})
		d := &device{server: s, userAgent: firefox}
		assert.Equal(t, http.StatusCreated, d.signIn(testPassword).Code)
		return d, &during
	}

	upload := func(d *device, size int, sayLength bool) *httptest.ResponseRecorder {
		var body bytes.Buffer
		form := multipart.NewWriter(&body)
		part := must.Panic(form.CreateFormFile("archive", "backup.tar.gz"))
		_, _ = part.Write(make([]byte, size))
		_ = form.Close()
		req := httptest.NewRequest(http.MethodPost, "/api/v1/apps/app/backups/upload", &body)
		req.Header.Set("Content-Type", form.FormDataContentType())
		if !sayLength {
			req.ContentLength = -1
		}
		req.AddCookie(d.cookie)
		rec := httptest.NewRecorder()
		d.server.router.ServeHTTP(rec, req)
		return rec
	}

	t.Run("should leave nothing in the temporary folder", func(t *testing.T) {
		d, during := arrange(t, 100<<20)

		upload(d, 40<<20, true)

		assert.HasLength(t, 1, *during) // It was there
		assert.HasLength(t, 0, must.Panic(os.ReadDir(os.TempDir())))
	})

	t.Run("should say when an archive is too large, whether the browser tells its size or not", func(t *testing.T) {
		d, during := arrange(t, 1)

		for _, sayLength := range []bool{true, false} {
			rec := upload(d, 3<<20, sayLength)

			assert.Equal(t, http.StatusBadRequest, rec.Code)
			assert.True(t, strings.Contains(rec.Body.String(), "archive_too_large"), rec.Body.String())
		}

		assert.HasLength(t, 0, *during)
	})
}

func Test_RequestBackup(t *testing.T) {
	s := authServer(t)
	var got []bool
	bus.Register(s.bus.(bus.Bus), func(_ context.Context, cmd request_backup.Command) (string, error) {
		got = append(got, cmd.StopContainers.Get(true))
		return "", io.EOF
	})
	d := &device{server: s, userAgent: firefox}
	d.signIn(testPassword)

	for _, body := range []string{`{"environment":"production"}`, `{"environment":"production","stop_containers":false}`} {
		d.send(http.MethodPost, "/apps/app/backups", body)
	}

	// A database copied while it writes may not start again: not the default
	assert.HasLength(t, 2, got)
	assert.True(t, got[0])
	assert.False(t, got[1])
}
