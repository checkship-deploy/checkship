package serve

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/gin-gonic/gin"
)

// The apps checkship deploys are often on the same domain as the dashboard. A request from one of
// their pages carries the cookie, even though it is SameSite=Strict.
func Test_RequestsFromOtherSites(t *testing.T) {
	arrange := func(t *testing.T) *device {
		d := &device{server: authServer(t), userAgent: firefox}
		assert.Equal(t, http.StatusCreated, d.signIn(testPassword).Code)
		return d
	}

	send := func(d *device, method, target, body, kind, from string) int {
		req := httptest.NewRequest(method, "/api/v1"+target, strings.NewReader(body))
		req.Header.Set("Content-Type", kind)
		req.AddCookie(d.cookie)

		if from != "" {
			req.Header.Set("Sec-Fetch-Site", from)
		}

		rec := httptest.NewRecorder()
		d.server.router.ServeHTTP(rec, req)
		return rec.Code
	}

	const form = "application/x-www-form-urlencoded"

	for _, from := range []string{"same-site", "cross-site"} {
		t.Run("should refuse a form sent from a "+from+" page", func(t *testing.T) {
			d := arrange(t)

			assert.Equal(t, http.StatusForbidden, send(d, http.MethodPost, "/sessions", "Email="+testEmail+"&Password="+testPassword, form, from))
			assert.Equal(t, http.StatusForbidden, send(d, http.MethodDelete, "/sessions", "", form, from))
			assert.Equal(t, http.StatusOK, send(d, http.MethodGet, "/profile", "", form, from)) // Its page can't read the answer.
		})
	}

	// Browsers leave the header out without HTTPS, and so do curl and CI.
	for _, from := range []string{"same-origin", "none", ""} {
		t.Run("should accept the dashboard and other clients: "+from, func(t *testing.T) {
			assert.Equal(t, http.StatusNoContent, send(arrange(t), http.MethodDelete, "/sessions", "", "application/json", from))
		})
	}
}

func Test_SecurityHeaders(t *testing.T) {
	d := &device{server: authServer(t), userAgent: firefox}
	d.signIn(testPassword)

	for _, target := range []string{"/", "/signin/", "/nope", "/api/v1/profile"} {
		t.Run("should protect "+target, func(t *testing.T) {
			rec := httptest.NewRecorder()
			req := httptest.NewRequest(http.MethodGet, target, nil)
			req.AddCookie(d.cookie)
			d.server.router.ServeHTTP(rec, req)

			assert.Equal(t, "frame-ancestors 'none'", rec.Header().Get("Content-Security-Policy"))
			assert.Equal(t, "nosniff", rec.Header().Get("X-Content-Type-Options"))
			assert.Equal(t, "same-origin", rec.Header().Get("Referrer-Policy"))
		})
	}

	t.Run("should not let anything store the profile, which has the API key", func(t *testing.T) {
		assert.Equal(t, "no-store", d.send(http.MethodGet, "/profile", "").Header().Get("Cache-Control"))
	})
}

func Test_SignInBodyLimit(t *testing.T) {
	d := &device{server: authServer(t), userAgent: firefox}

	rec := d.send(http.MethodPost, "/sessions", `{"email":"`+testEmail+`","password":"`+testPassword+`","x":"`+strings.Repeat("x", maxSignInBody)+`"}`)

	assert.Equal(t, http.StatusUnprocessableEntity, rec.Code)
}

func Test_SlashRedirectStaysOnThisSite(t *testing.T) {
	router := gin.New()
	router.Use(serveDashboard(fstest.MapFS{"404.html": &fstest.MapFile{}, "apps/__id__/index.html": &fstest.MapFile{}}, fstest.MapFS{}))

	for _, target := range []string{"//apps/2aBc", "//evil.example/apps/2aBc"} {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "http://checkship.test"+target, nil))

		assert.Equal(t, false, strings.HasPrefix(rec.Header().Get("Location"), "//"))
	}
}
