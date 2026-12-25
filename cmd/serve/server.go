package serve

import (
	"context"
	"embed"
	"io"
	"io/fs"
	"mime"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path"
	"regexp"
	"slices"
	"strings"
	"syscall"
	"time"

	"github.com/checkship-deploy/checkship/cmd/startup"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	authsqlite "github.com/checkship-deploy/checkship/internal/auth/infra/sqlite"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/live"
	"github.com/checkship-deploy/checkship/pkg/log"
	"github.com/gin-contrib/sessions"
	"github.com/gin-gonic/gin"
)

//go:embed all:front/build/*
var front embed.FS

//go:embed all:web/out/*
var web embed.FS

const sessionName = "checkship"

type (
	// Configuration options needed by the server to handle request correctly.
	ServerOptions interface {
		Secret() []byte
		IsSecure() bool
		IsDebug() bool
		ListenAddress() string
		BackupsMaxUploadSize() int64
	}

	server struct {
		options               ServerOptions
		router                *gin.Engine
		bus                   bus.Dispatcher
		logger                log.Logger
		usersReader           domain.UsersReader
		sessionsStore         authsqlite.SessionsStore
		scheduledJobsStore    bus.ScheduledJobsStore
		live                  *live.Hub
		logsLimiter           *live.Limiter
		deploymentLogsLimiter *live.Limiter
		domainChecksLimiter   *live.Limiter      // A check resolves DNS and may open TLS connections: a few at a time
		logSignals            *live.Signals      // Notified each time a deployment log is written
		shutdown              context.Context    // Done when the server shuts down: ends the runtime logs streams
		stopStreams           context.CancelFunc // Cancels shutdown
	}
)

func newHttpServer(options ServerOptions, root startup.ServerRoot) *server {
	gin.SetMode(gin.ReleaseMode)

	s := &server{
		options:               options,
		router:                gin.New(),
		usersReader:           root.UsersReader(),
		sessionsStore:         root.SessionsStore(),
		scheduledJobsStore:    root.ScheduledJobsStore(),
		live:                  root.Live(),
		logsLimiter:           live.NewLimiter(logsStreamsPerUser, logsStreamsTotal),
		deploymentLogsLimiter: live.NewLimiter(deploymentLogsStreamsPerUser, deploymentLogsStreamsTotal),
		domainChecksLimiter:   live.NewLimiter(2, 10),
		logSignals:            root.LogSignals(),
		bus:                   root.Bus(),
		logger:                root.Logger(),
	}

	s.shutdown, s.stopStreams = context.WithCancel(context.Background())

	_ = s.router.SetTrustedProxies(nil)

	if options.IsDebug() {
		s.router.Use(s.requestLogger)
	}

	s.router.Use(s.recoverer, securityHeaders, sessions.Sessions(sessionName, newCookieStore(options)))

	// Let's register every routes now!
	v1 := s.router.Group("/api/v1", refuseOtherSites)

	// Public routes
	v1.POST("/sessions", limitBody(maxSignInBody), s.createSessionHandler())
	v1.GET("/healthcheck", s.healthcheckHandler)

	// Authenticated routes
	v1secured := v1.Group("", s.authenticate(false))
	v1secured.DELETE("/session", s.deleteSessionHandler())
	v1secured.GET("/sessions", s.listSessionsHandler())
	v1secured.DELETE("/sessions", s.endOtherSessionsHandler())
	v1secured.DELETE("/sessions/:id", s.endSessionHandler())
	v1secured.GET("/jobs", s.listJobsHandler())
	v1secured.DELETE("/jobs/:id", s.deleteJobsHandler())
	v1secured.GET("/dashboard/summary", s.dashboardSummaryHandler())
	v1secured.GET("/dashboard/apps", s.dashboardAppsHandler())
	v1secured.GET("/dashboard/activity", s.dashboardActivityHandler())
	v1secured.GET("/events", s.whileSignedIn(streamSessionCheck), s.eventsHandler())
	v1secured.GET("/profile", s.getProfileHandler())
	v1secured.PATCH("/profile", s.updateProfileHandler())
	v1secured.PUT("/profile/key", s.refreshProfileKeyHandler())
	v1secured.POST("/targets", s.createTargetHandler())
	v1secured.PATCH("/targets/:id", s.updateTargetHandler())
	v1secured.POST("/targets/:id/reconfigure", s.reconfigureTargetHandler())
	v1secured.GET("/targets", s.listTargetsHandler())
	v1secured.GET("/targets/:id", s.getTargetByIDHandler())
	v1secured.DELETE("/targets/:id", s.deleteTargetHandler())
	v1secured.POST("/registries", s.createRegistryHandler())
	v1secured.PATCH("/registries/:id", s.updateRegistryHandler())
	v1secured.DELETE("/registries/:id", s.deleteRegistryHandler())
	v1secured.GET("/registries", s.listRegistriesHandler())
	v1secured.GET("/registries/:id", s.getRegistryByIDHandler())
	v1secured.GET("/apps", s.listAppsHandler())
	v1secured.GET("/targets/:id/cloudflare", s.cloudflareStatusHandler())
	v1secured.PUT("/targets/:id/cloudflare", s.connectCloudflareHandler())
	v1secured.POST("/targets/:id/cloudflare/setup", s.setupCloudflareHandler())
	v1secured.DELETE("/targets/:id/cloudflare", s.disconnectCloudflareHandler())
	v1secured.POST("/apps", s.createAppHandler())
	v1secured.PATCH("/apps/:id", s.updateAppHandler())
	v1secured.DELETE("/apps/:id", s.requestAppCleanupHandler())
	v1secured.GET("/backup-storage", s.getBackupStorageHandler())
	v1secured.PUT("/backup-storage", s.updateBackupStorageHandler())
	v1secured.POST("/backup-storage/test", s.testBackupStorageHandler())
	v1secured.POST("/backup-storage/move", s.moveBackupsHandler())

	// Allow API Key authentication for those routes
	// FIXME: in the future, maybe all the API should be accessible, but not before https://github.com/checkship-deploy/checkship/issues/45
	v1securedAllowApi := v1.Group("", s.authenticate(true))
	v1securedAllowApi.GET("/apps/:id", s.getAppByIDHandler())
	v1securedAllowApi.GET("/apps/:id/domains/check", s.checkAppDomainsHandler())
	v1securedAllowApi.POST("/apps/:id/deployments", s.queueDeploymentHandler())
	v1securedAllowApi.GET("/apps/:id/deployments", s.listDeploymentsByAppHandler())
	v1securedAllowApi.GET("/apps/:id/deployments/:number", s.getDeploymentByIDHandler())
	v1securedAllowApi.POST("/apps/:id/deployments/:number/redeploy", s.redeployHandler())
	v1securedAllowApi.POST("/apps/:id/deployments/:number/promote", s.promoteHandler())
	v1securedAllowApi.POST("/apps/:id/deployments/:number/cancel", s.cancelDeploymentHandler())
	v1securedAllowApi.GET("/apps/:id/deployments/:number/logs", s.getDeploymentLogsHandler())
	v1securedAllowApi.GET("/apps/:id/deployments/:number/logs/stream", s.whileSignedIn(streamSessionCheck), s.deploymentLogsStreamHandler())
	v1securedAllowApi.GET("/apps/:id/logs", s.whileSignedIn(streamSessionCheck), s.appLogsHandler())
	v1securedAllowApi.GET("/apps/:id/services", s.appServicesHandler())
	v1securedAllowApi.GET("/apps/:id/volumes", s.appVolumesHandler())
	v1securedAllowApi.GET("/apps/:id/backups", s.listAppBackupsHandler())
	v1securedAllowApi.POST("/apps/:id/backups", s.requestBackupHandler())
	v1securedAllowApi.POST("/apps/:id/backups/upload", s.uploadBackupHandler())
	v1securedAllowApi.GET("/backups", s.listBackupsHandler())
	v1securedAllowApi.GET("/backups/:id", s.getBackupHandler())
	v1securedAllowApi.GET("/backups/:id/download", s.downloadBackupHandler())
	v1securedAllowApi.POST("/backups/:id/restore", s.restoreBackupHandler())
	v1securedAllowApi.POST("/backups/:id/store", s.storeBackupHandler())
	v1securedAllowApi.POST("/backups/:id/retry", s.retryBackupHandler())
	v1securedAllowApi.POST("/backups/:id/cancel", s.cancelBackupHandler())
	v1securedAllowApi.POST("/backups/:id/restores/:restore/cancel", s.cancelRestoreHandler())
	v1securedAllowApi.DELETE("/backups/:id", s.deleteBackupHandler())

	s.router.Use(serveDashboard(embeddedDashboard()))

	return s
}

func (s *server) Listen() (finalErr error) {
	srv := &http.Server{
		Addr:              s.options.ListenAddress(),
		Handler:           s.router,
		ReadHeaderTimeout: 10 * time.Second, // Or slow clients could hold every connection.
	}

	// Event streams never go idle: end them first so the graceful shutdown doesn't wait for them.
	srv.RegisterOnShutdown(s.live.Close)
	srv.RegisterOnShutdown(s.stopStreams)

	s.logger.Infow("launching web server",
		"address", srv.Addr,
	)

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			finalErr = err
			quit <- syscall.SIGTERM
		}
	}()

	// Let's handle the graceful shutdown of the http server
	<-quit
	s.logger.Info("shutting down the web server, please wait")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		finalErr = err
	}

	return finalErr
}

func (s *server) Logger() log.Logger { return s.logger }
func (s *server) IsSecure() bool     { return s.options.IsSecure() }

// The dashboard moves from Svelte (front) to Next.js (web), page by page. A file is looked up in
// each build in turn, so a page that exists in both comes from the first one.
type dashboardFS []http.FileSystem

func (d dashboardFS) Open(name string) (http.File, error) {
	for _, build := range d {
		if file, err := build.Open(name); !os.IsNotExist(err) {
			return file, err
		}
	}

	return nil, fs.ErrNotExist
}

func embeddedDashboard() (next, svelte fs.FS) {
	next, _ = fs.Sub(web, "web/out")
	svelte, _ = fs.Sub(front, "front/build")

	return next, svelte
}

// A page of web with an ID in its address, such as /apps/[id]. The export has it once, with a
// stand-in for the ID: apps/__id__/index.html, and the .txt files that links load.
type idPage struct {
	pattern string // Of the address, for path.Match: /apps/*/index.html
	file    string // apps/__id__/index.html
}

var (
	standIn = regexp.MustCompile(`^__\w+__$`)
	// What can take the place of a stand-in. Strict, because it is written into HTML and scripts.
	pageID = regexp.MustCompile(`^[\w-]+$`)
)

func findIDPages(build fs.FS) (pages []idPage) {
	_ = fs.WalkDir(build, ".", func(file string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		segments := strings.Split(file, "/")
		for i, segment := range segments {
			if standIn.MatchString(segment) {
				segments[i] = "*"
			}
		}
		if pattern := path.Join(segments...); pattern != file {
			pages = append(pages, idPage{"/" + pattern, file})
		}
		return nil
	})

	// The most exact address first: /deployments/new before /deployments/[number].
	slices.SortStableFunc(pages, func(a, b idPage) int {
		return strings.Count(a.pattern, "*") - strings.Count(b.pattern, "*")
	})

	return pages
}

// Puts the IDs of the address in the page, so it starts as if it had been exported for them.
func (p idPage) render(build fs.FS, name string) ([]byte, bool) {
	if matched, _ := path.Match(p.pattern, name); !matched {
		return nil, false
	}

	var replacements []string
	ids := strings.Split(strings.TrimPrefix(name, "/"), "/")
	for i, segment := range strings.Split(p.file, "/") {
		if !standIn.MatchString(segment) {
			continue
		}
		if !pageID.MatchString(ids[i]) {
			return nil, false
		}
		replacements = append(replacements, segment, ids[i])
	}

	content, err := fs.ReadFile(build, p.file)
	return []byte(strings.NewReplacer(replacements...).Replace(string(content))), err == nil
}

// Pages that are still in Svelte and have no file of their own: fallback.html draws them. A line
// goes when its page moves to web.
var sveltePages = []string{
	"/backups",
	"/backups/storage",
}

func isSveltePage(name string) bool {
	return slices.ContainsFunc(sveltePages, func(pattern string) bool {
		matched, _ := path.Match(pattern, name)
		return matched
	})
}

// Where a page is now that had another address before: bookmarks still have it. Browsers keep what
// follows the #.
func formerPage(name string) (string, bool) {
	if name == "/profile" {
		return "/settings/", true
	}

	segments := strings.Split(name, "/")
	if len(segments) != 4 || segments[3] != "edit" || !pageID.MatchString(segments[2]) {
		return "", false
	}

	switch segments[1] {
	case "targets":
		return "/targets/" + segments[2] + "/settings/", true
	case "registries":
		return "/registries/" + segments[2] + "/", true
	default:
		return "", false
	}
}

func serveDashboard(next, svelte fs.FS) gin.HandlerFunc {
	files := dashboardFS{http.FS(next), http.FS(svelte)}
	pages := findIDPages(next)

	return func(ctx *gin.Context) {
		filepath := ctx.Request.URL.Path

		if address, hasMoved := formerPage(path.Clean(filepath)); hasMoved {
			ctx.Redirect(http.StatusMovedPermanently, address)
			return
		}

		// If it has a trailing slash, it should be a pretty url so append "index.html"
		if strings.HasSuffix(filepath, "/") {
			filepath = path.Join(filepath, "index.html")
		}

		// Check if the file exists
		file, err := files.Open(filepath)

		if os.IsNotExist(err) {
			if serveIDPage(ctx, next, pages, filepath) {
				return
			}

			if isSveltePage(path.Clean(ctx.Request.URL.Path)) {
				ctx.FileFromFS("/fallback.html", files)
			} else {
				serveNotFound(ctx, files)
			}
			return
		}

		if err == nil {
			// File was found, if it was a fingerprinted asset, add a cache control header.
			extension := path.Ext(filepath)

			switch extension {
			case ".css", ".js":
				ctx.Header("Cache-Control", "max-age=31536000, immutable")
			}

			file.Close()
		}

		ctx.FileFromFS(ctx.Request.URL.Path, files)
	}
}

func serveIDPage(ctx *gin.Context, build fs.FS, pages []idPage, name string) bool {
	for _, page := range pages {
		if content, ok := page.render(build, name); ok {
			ctx.Data(http.StatusOK, mime.TypeByExtension(path.Ext(name)), content)
			return true
		}

		// The same as http.FileServer does for the other pages.
		if _, ok := page.render(build, path.Join(name, "index.html")); ok {
			// Clean, because browsers read an address that starts with // as another site.
			address := url.URL{Path: path.Clean(name) + "/", RawQuery: ctx.Request.URL.RawQuery}
			ctx.Redirect(http.StatusMovedPermanently, address.String())
			return true
		}
	}

	return false
}

// http.FileServer always answers 200 for a file it finds, so the page is written here.
func serveNotFound(ctx *gin.Context, files http.FileSystem) {
	page, err := files.Open("/404.html")

	if err != nil {
		ctx.Status(http.StatusNotFound)
		return
	}

	defer page.Close()

	ctx.Header("Content-Type", "text/html; charset=utf-8")
	ctx.Status(http.StatusNotFound)
	_, _ = io.Copy(ctx.Writer, page)
}
