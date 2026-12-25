package serve

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"

	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/gin-gonic/gin"
)

func Test_ServeDashboard(t *testing.T) {
	file := func(content string) *fstest.MapFile { return &fstest.MapFile{Data: []byte(content)} }

	build := fstest.MapFS{
		".keep":                   file(""),
		"404.html":                file("not found"),
		"index.html":              file("dashboard"),
		"signin/index.html":       file("sign-in"),
		"_next/static/chunk.js":   file("script"),
		"_next/static/font.woff2": file("font"),
	}

	get := func(target string, build fstest.MapFS) *httptest.ResponseRecorder {
		router := gin.New()
		router.Use(serveDashboard(build))

		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
		return rec
	}

	const forever = "max-age=31536000, immutable"

	tests := []struct {
		target, body, cache string
	}{
		{"/signin/", "sign-in", ""},
		{"/signin/?redirectTo=%2Fapps%2F", "sign-in", ""},
		{"/", "dashboard", ""},
		{"/_next/static/chunk.js", "script", forever},
		{"/_next/static/font.woff2", "font", ""},
	}

	for _, tt := range tests {
		t.Run("should serve "+tt.target, func(t *testing.T) {
			rec := get(tt.target, build)

			assert.Equal(t, http.StatusOK, rec.Code)
			assert.Equal(t, tt.body, rec.Body.String())
			assert.Equal(t, tt.cache, rec.Header().Get("Cache-Control"))
		})
	}

	t.Run("should keep the query when it adds the trailing slash", func(t *testing.T) {
		rec := get("/signin?redirectTo=%2Fapps%2F", build)

		assert.Equal(t, http.StatusMovedPermanently, rec.Code)
		assert.Equal(t, "signin/?redirectTo=%2Fapps%2F", rec.Header().Get("Location"))
	})

	for _, target := range []string{"/nope", "/apps/2aBc/nope", "/backups/storage/", "/backups/nope", "/fallback.html", "/gone.js", "/api/v1/nope"} {
		t.Run("should not find "+target, func(t *testing.T) {
			rec := get(target, build)

			assert.Equal(t, http.StatusNotFound, rec.Code)
			assert.Equal(t, "not found", rec.Body.String())
			assert.Equal(t, "", rec.Header().Get("Cache-Control"))
		})
	}

	t.Run("should answer 404 when the dashboard was not built", func(t *testing.T) {
		rec := get("/signin/", fstest.MapFS{".keep": file("")})

		assert.Equal(t, http.StatusNotFound, rec.Code)
	})
}

func Test_PagesWithAnID(t *testing.T) {
	file := func(content string) *fstest.MapFile { return &fstest.MapFile{Data: []byte(content)} }

	router := gin.New()
	router.Use(serveDashboard(fstest.MapFS{
		"404.html":                               file("not found"),
		"apps/index.html":                        file("list"),
		"apps/new/index.html":                    file("new"),
		"apps/__id__/index.html":                 file("app __id__, again __id__"),
		"apps/__id__/index.txt":                  file("data __id__"),
		"apps/__id__/runs/__number__/index.html": file("run __number__ of __id__"),
		"apps/__id__/runs/new/index.html":        file("new run of __id__"),
	}))

	get := func(target string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
		return rec
	}

	const html, text = "text/html; charset=utf-8", "text/plain; charset=utf-8"

	for _, tt := range []struct{ target, body, kind string }{
		{"/apps/", "list", html},
		{"/apps/new/", "new", html},
		{"/apps/2aBc/", "app 2aBc, again 2aBc", html},
		{"/apps/2aBc/index.txt?_rsc=1", "data 2aBc", text},
		{"/apps/2aBc/runs/3/", "run 3 of 2aBc", html},
		{"/apps/2aBc/runs/new/", "new run of 2aBc", html},
	} {
		t.Run("should serve "+tt.target, func(t *testing.T) {
			rec := get(tt.target)

			assert.Equal(t, http.StatusOK, rec.Code)
			assert.Equal(t, tt.body, rec.Body.String())
			assert.Equal(t, tt.kind, rec.Header().Get("Content-Type"))
		})
	}

	t.Run("should add the trailing slash and keep the query", func(t *testing.T) {
		rec := get("/apps/2aBc?tab=logs")

		assert.Equal(t, http.StatusMovedPermanently, rec.Code)
		assert.Equal(t, "/apps/2aBc/?tab=logs", rec.Header().Get("Location"))
	})

	for _, target := range []string{"/apps/2aBc/runs/%3Cscript%3E/", "/apps/2aBc/runs/%22/", "/apps/2aBc/runs/a%2Fb/", "/apps/2aBc/runs/../../../x/", "/apps/2aBc/runs/3/nope.txt"} {
		t.Run("should not find "+target, func(t *testing.T) {
			rec := get(target)

			assert.Equal(t, http.StatusNotFound, rec.Code)
			assert.Equal(t, "not found", rec.Body.String())
		})
	}
}

func Test_FormerPages(t *testing.T) {
	router := gin.New()
	router.Use(serveDashboard(
		fstest.MapFS{"apps/__id__/edit/index.html": {Data: []byte("settings of __id__")}},
	))

	get := func(target string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
		return rec
	}

	for _, tt := range []struct{ from, to string }{
		{"/profile", "/settings/"},
		{"/profile/", "/settings/"},
		{"/targets/2aBc/edit", "/targets/2aBc/settings/"},
		{"/targets/2aBc/edit/", "/targets/2aBc/settings/"},
		{"/registries/2aBc/edit", "/registries/2aBc/"},
	} {
		t.Run("should send "+tt.from+" to "+tt.to, func(t *testing.T) {
			rec := get(tt.from)

			assert.Equal(t, http.StatusMovedPermanently, rec.Code)
			assert.Equal(t, tt.to, rec.Header().Get("Location"))
		})
	}

	t.Run("should leave the other edit pages where they are", func(t *testing.T) {
		assert.Equal(t, "settings of 2aBc", get("/apps/2aBc/edit/").Body.String())
	})

	t.Run("should not put anything but an ID in the new address", func(t *testing.T) {
		assert.Equal(t, http.StatusNotFound, get("/targets/%22%3E/edit").Code)
	})
}
