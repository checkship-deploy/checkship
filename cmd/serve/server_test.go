package serve

import (
	"io/fs"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/gin-gonic/gin"
)

func Test_ServeDashboard(t *testing.T) {
	file := func(content string) *fstest.MapFile { return &fstest.MapFile{Data: []byte(content)} }

	next := fstest.MapFS{
		".keep":                   file(""),
		"404.html":                file("next not found"),
		"index.html":              file("next dashboard"),
		"signin/index.html":       file("next sign-in"),
		"_next/static/chunk.js":   file("next script"),
		"_next/static/font.woff2": file("next font"),
	}
	svelte := fstest.MapFS{
		"fallback.html":     file("svelte fallback"),
		"signin/index.html": file("svelte sign-in"),
		"_app/start.js":     file("svelte script"),
	}

	get := func(target string, next, svelte fstest.MapFS) *httptest.ResponseRecorder {
		router := gin.New()
		router.Use(serveDashboard(next, svelte))

		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
		return rec
	}

	const forever = "max-age=31536000, immutable"

	tests := []struct {
		target, body, cache string
	}{
		{"/signin/", "next sign-in", ""},
		{"/signin/?redirectTo=%2Fapps%2F", "next sign-in", ""},
		{"/", "next dashboard", ""},
		{"/backups", "svelte fallback", ""},
		{"/backups/storage/", "svelte fallback", ""},
		{"/_next/static/chunk.js", "next script", forever},
		{"/_next/static/font.woff2", "next font", ""},
		{"/_app/start.js", "svelte script", forever},
	}

	for _, tt := range tests {
		t.Run("should serve "+tt.target, func(t *testing.T) {
			rec := get(tt.target, next, svelte)

			assert.Equal(t, http.StatusOK, rec.Code)
			assert.Equal(t, tt.body, rec.Body.String())
			assert.Equal(t, tt.cache, rec.Header().Get("Cache-Control"))
		})
	}

	t.Run("should keep the query when it adds the trailing slash", func(t *testing.T) {
		rec := get("/signin?redirectTo=%2Fapps%2F", next, svelte)

		assert.Equal(t, http.StatusMovedPermanently, rec.Code)
		assert.Equal(t, "signin/?redirectTo=%2Fapps%2F", rec.Header().Get("Location"))
	})

	for _, target := range []string{"/nope", "/apps/2aBc/nope", "/backups/nope", "/gone.js", "/api/v1/nope"} {
		t.Run("should not find "+target, func(t *testing.T) {
			rec := get(target, next, svelte)

			assert.Equal(t, http.StatusNotFound, rec.Code)
			assert.Equal(t, "next not found", rec.Body.String())
			assert.Equal(t, "", rec.Header().Get("Cache-Control"))
		})
	}

	t.Run("should serve the Svelte pages when the Next.js build is empty", func(t *testing.T) {
		rec := get("/signin/", fstest.MapFS{".keep": file("")}, svelte)

		assert.Equal(t, "svelte sign-in", rec.Body.String())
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
	}, fstest.MapFS{"fallback.html": file("svelte fallback")}))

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
		{"/backups/", "svelte fallback", html}, // It did not move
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
		fstest.MapFS{"fallback.html": {Data: []byte("svelte")}},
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

// A page that is missing from the list would show "not found" when someone opens or reloads it.
func Test_SveltePages(t *testing.T) {
	const root = "front/src/routes/(main)"
	param := regexp.MustCompile(`\[\w+\]`)

	err := filepath.WalkDir(root, func(name string, _ fs.DirEntry, err error) error {
		if err != nil || filepath.Base(name) != "+page.svelte" {
			return err
		}

		address := "/" + strings.Trim(strings.TrimPrefix(filepath.ToSlash(filepath.Dir(name)), root), "/")
		address = param.ReplaceAllString(address, "2aBc")

		t.Run("should serve "+address, func(t *testing.T) {
			assert.True(t, isSveltePage(address))
		})
		return nil
	})

	assert.Nil(t, err)
}
