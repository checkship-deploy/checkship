package serve

import (
	"bufio"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/cmd/startup"
	"github.com/checkship-deploy/checkship/internal/auth/app/create_first_account"
	"github.com/checkship-deploy/checkship/internal/auth/app/get_profile"
	"github.com/checkship-deploy/checkship/internal/auth/app/list_sessions"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	authinfra "github.com/checkship-deploy/checkship/internal/auth/infra"
	authsqlite "github.com/checkship-deploy/checkship/internal/auth/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/bus/memory"
	"github.com/checkship-deploy/checkship/pkg/live"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/checkship-deploy/checkship/pkg/must"
	"github.com/checkship-deploy/checkship/pkg/storage/sqlite"
	"github.com/gin-gonic/gin"
)

const (
	testEmail    = "admin@example.com"
	testPassword = "admin"
	nextPassword = "four quiet river stones"
	firefox      = "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0"
	chrome       = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36"
)

type testOptions struct{ ServerOptions }

func (testOptions) Secret() []byte              { return []byte("secret") }
func (testOptions) IsSecure() bool              { return false }
func (testOptions) IsDebug() bool               { return false }
func (testOptions) BackupsMaxUploadSize() int64 { return 1 }

// The services that signing in needs. The others are missing.
type authRoot struct {
	startup.ServerRoot

	bus      bus.Bus
	logger   log.Logger
	users    domain.UsersReader
	sessions authsqlite.SessionsStore
	hub      *live.Hub
}

func (r *authRoot) Bus() bus.Dispatcher                        { return r.bus }
func (r *authRoot) Logger() log.Logger                         { return r.logger }
func (r *authRoot) UsersReader() domain.UsersReader            { return r.users }
func (r *authRoot) SessionsStore() authsqlite.SessionsStore    { return r.sessions }
func (r *authRoot) ScheduledJobsStore() bus.ScheduledJobsStore { return nil }
func (r *authRoot) Live() *live.Hub                            { return r.hub }
func (r *authRoot) LogSignals() *live.Signals                  { return live.NewSignals() }

// The real routes on a new database with one account.
func authServer(t *testing.T) *server {
	root := &authRoot{bus: memory.NewBus(), logger: must.Panic(log.NewLogger()), hub: live.NewHub(5, 100, 4)}
	db := must.Panic(sqlite.Open("file:"+filepath.Join(t.TempDir(), "test.db")+"?_foreign_keys=yes&_txlock=immediate", root.logger, root.bus))

	t.Cleanup(func() { db.Close() })

	var err error
	root.users, root.sessions, err = authinfra.Setup(root.logger, db, root.bus)
	assert.Nil(t, err)
	must.Panic(bus.Send(root.bus, context.Background(), create_first_account.Command{Email: testEmail, Password: testPassword}))

	return newHttpServer(testOptions{}, root)
}

// A browser: it keeps its cookie.
type device struct {
	server    *server
	userAgent string
	cookie    *http.Cookie
}

func (d *device) send(method, target, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/api/v1"+target, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", d.userAgent)

	if d.cookie != nil {
		req.AddCookie(d.cookie)
	}

	rec := httptest.NewRecorder()
	d.server.router.ServeHTTP(rec, req)

	for _, cookie := range rec.Result().Cookies() {
		d.cookie = cookie
	}

	return rec
}

func (d *device) signIn(password string) *httptest.ResponseRecorder {
	return d.send(http.MethodPost, "/sessions", `{"email":"`+testEmail+`","password":"`+password+`"}`)
}

func (d *device) list(t *testing.T) (sessions []list_sessions.Session) {
	rec := d.send(http.MethodGet, "/sessions", "")
	assert.Equal(t, http.StatusOK, rec.Code)
	assert.Nil(t, json.Unmarshal(rec.Body.Bytes(), &sessions))
	return sessions
}

func Test_Sessions(t *testing.T) {
	arrange := func(t *testing.T) (laptop, office *device) {
		s := authServer(t)
		laptop, office = &device{server: s, userAgent: firefox}, &device{server: s, userAgent: chrome}

		for _, d := range []*device{laptop, office} {
			assert.Equal(t, http.StatusCreated, d.signIn(testPassword).Code)
		}

		return laptop, office
	}

	isSignedIn := func(d device) bool { return d.send(http.MethodGet, "/profile", "").Code == http.StatusOK }

	t.Run("should keep the cookie as long as a session can last, out of reach of scripts", func(t *testing.T) {
		laptop, _ := arrange(t)

		assert.Equal(t, int(domain.SessionLifetime.Seconds()), laptop.cookie.MaxAge)
		assert.True(t, laptop.cookie.HttpOnly)
		assert.Equal(t, http.SameSiteStrictMode, laptop.cookie.SameSite)
	})

	t.Run("should list the devices, with the one asking", func(t *testing.T) {
		laptop, _ := arrange(t)
		sessions := laptop.list(t)

		assert.HasLength(t, 2, sessions)

		for _, session := range sessions {
			assert.Equal(t, session.Browser == "Firefox", session.IsCurrent)
			assert.True(t, session.ExpiresAt.After(time.Now()))
		}
	})

	t.Run("should refuse a copied cookie after signing out", func(t *testing.T) {
		laptop, office := arrange(t)
		copied := *laptop

		assert.Equal(t, http.StatusNoContent, laptop.send(http.MethodDelete, "/session", "").Code)
		assert.False(t, isSignedIn(copied))
		assert.True(t, isSignedIn(*office))
	})

	t.Run("should sign another device out, once", func(t *testing.T) {
		laptop, office := arrange(t)

		for _, session := range laptop.list(t) {
			if session.IsCurrent {
				continue
			}

			assert.Equal(t, http.StatusNoContent, laptop.send(http.MethodDelete, "/sessions/"+session.ID, "").Code)
			assert.Equal(t, http.StatusNotFound, laptop.send(http.MethodDelete, "/sessions/"+session.ID, "").Code)
		}

		assert.False(t, isSignedIn(*office))
		assert.True(t, isSignedIn(*laptop))
	})

	t.Run("should sign all the others out", func(t *testing.T) {
		laptop, office := arrange(t)

		assert.Equal(t, http.StatusNoContent, laptop.send(http.MethodDelete, "/sessions", "").Code)
		assert.False(t, isSignedIn(*office))
		assert.HasLength(t, 1, laptop.list(t))
	})

	t.Run("should give this device a new cookie and sign the others out after a new password", func(t *testing.T) {
		laptop, office := arrange(t)
		copied := *laptop

		rec := laptop.send(http.MethodPatch, "/profile", `{"password":"`+nextPassword+`"}`)
		assert.Equal(t, http.StatusBadRequest, rec.Code)
		assert.True(t, strings.Contains(rec.Body.String(), "invalid_current_password"))

		rec = laptop.send(http.MethodPatch, "/profile", `{"current_password":"`+testPassword+`","password":"`+nextPassword+`"}`)
		assert.Equal(t, http.StatusOK, rec.Code)
		assert.True(t, isSignedIn(*laptop))
		assert.False(t, isSignedIn(copied))
		assert.False(t, isSignedIn(*office))
		assert.Equal(t, http.StatusBadRequest, office.signIn(testPassword).Code)
		assert.Equal(t, http.StatusCreated, office.signIn(nextPassword).Code)
	})

	t.Run("should say how long to wait after five wrong passwords", func(t *testing.T) {
		laptop, office := arrange(t)

		for range 5 {
			assert.Equal(t, http.StatusBadRequest, office.signIn("wrong").Code)
		}

		rec := office.signIn(testPassword)
		assert.Equal(t, http.StatusTooManyRequests, rec.Code)
		assert.Equal(t, "60", rec.Header().Get("Retry-After"))
		assert.Equal(t, `{"code":"too_many_attempts"}`, rec.Body.String())
		assert.True(t, isSignedIn(*laptop)) // Devices already signed in keep working
	})

	t.Run("should refuse the api key on the account", func(t *testing.T) {
		laptop, _ := arrange(t)
		var profile get_profile.Profile
		assert.Nil(t, json.Unmarshal(laptop.send(http.MethodGet, "/profile", "").Body.Bytes(), &profile))

		for _, target := range []string{"GET /sessions", "DELETE /sessions", "DELETE /sessions/any", "PATCH /profile"} {
			method, path, _ := strings.Cut(target, " ")
			req := httptest.NewRequest(method, "/api/v1"+path, nil)
			req.Header.Set("Authorization", "Bearer "+profile.APIKey)
			rec := httptest.NewRecorder()
			laptop.server.router.ServeHTTP(rec, req)

			assert.Equal(t, http.StatusUnauthorized, rec.Code, target)
		}
	})
}

func Test_WhileSignedIn(t *testing.T) {
	s := authServer(t)
	d := &device{server: s, userAgent: firefox}
	assert.Equal(t, http.StatusCreated, d.signIn(testPassword).Code)

	router := gin.New()
	router.GET("/events", func(ctx *gin.Context) {
		c := domain.WithSessionID(domain.WithUserID(ctx.Request.Context(), "u"), domain.SessionID(d.list(t)[0].ID))
		ctx.Request = ctx.Request.WithContext(c)
	}, s.whileSignedIn(20*time.Millisecond), s.eventsHandler())
	srv := httptest.NewServer(router)
	defer srv.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	res, err := http.DefaultClient.Do(must.Panic(http.NewRequestWithContext(ctx, http.MethodGet, srv.URL+"/events", nil)))
	assert.Nil(t, err)
	defer res.Body.Close()

	stream := bufio.NewReader(res.Body)
	_, err = stream.ReadString('\n')
	assert.Nil(t, err)

	assert.Equal(t, http.StatusNoContent, d.send(http.MethodDelete, "/session", "").Code)
	_, err = io.ReadAll(stream)
	assert.Nil(t, err) // Ended by the server, not by the timeout
}
