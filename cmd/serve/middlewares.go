package serve

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	httputils "github.com/checkship-deploy/checkship/pkg/http"
	"github.com/gin-contrib/sessions"
	"github.com/gin-gonic/gin"
)

const (
	userSessionKey      = "checkship-session"
	apiAuthHeader       = "Authorization"
	apiAuthPrefix       = "Bearer "
	apiAuthPrefixLength = len(apiAuthPrefix)
	maxSignInBody       = 16 << 10 // Anyone can send one: don't read more than it needs.
)

var (
	errUnauthorized = errors.New("unauthorized")
	errOtherSite    = errors.New("sent from another site")
)

func securityHeaders(ctx *gin.Context) {
	ctx.Header("Content-Security-Policy", "frame-ancestors 'none'") // Or a page could put the dashboard under its own buttons.
	ctx.Header("X-Content-Type-Options", "nosniff")
	ctx.Header("Referrer-Policy", "same-origin")
	ctx.Next()
}

// Only the dashboard's own pages can change something with the cookie. SameSite=Strict isn't
// enough: a deployed app on app.example.com is the same site as checkship.example.com.
// Browsers send this header over HTTPS and on localhost. Without it (curl, CI), the request goes on.
func refuseOtherSites(ctx *gin.Context) {
	switch ctx.GetHeader("Sec-Fetch-Site") {
	case "same-site", "cross-site":
		if ctx.Request.Method != http.MethodGet && ctx.Request.Method != http.MethodHead {
			_ = ctx.AbortWithError(http.StatusForbidden, errOtherSite)
			return
		}
	}

	ctx.Next()
}

func limitBody(size int64) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, size)
		ctx.Next()
	}
}

func (s *server) authenticate(withApiAccess bool) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		// First, try to find the session of the cookie
		session, err := s.cookieSession(ctx)

		if err != nil && !errors.Is(err, apperr.ErrNotFound) {
			httputils.HandleError(s, ctx, err)
			return
		}

		failed := err != nil

		// If it failed and api access is not allowed, return early
		if failed && !withApiAccess {
			_ = ctx.AbortWithError(http.StatusUnauthorized, errUnauthorized)
			return
		}

		// Else, if we do not fail, the session has been found, go on
		if !failed {
			c := ctx.Request.Context()

			if now := time.Now().UTC(); session.IsSeenAgain(now) {
				if err := s.sessionsStore.MarkSessionSeen(c, session.ID, now); err != nil {
					s.logger.Warnw("could not update the last use of a session", "error", err)
				}
			}

			ctx.Request = ctx.Request.WithContext(domain.WithSessionID(domain.WithUserID(c, session.UserID), session.ID))
			ctx.Next()
			return
		}

		// If we are here, look in the request header to check if an api key is present and check if it corresponds to an existing user
		authHeader := ctx.GetHeader(apiAuthHeader)

		if !strings.HasPrefix(authHeader, apiAuthPrefix) {
			_ = ctx.AbortWithError(http.StatusUnauthorized, errUnauthorized)
			return
		}

		id, err := s.usersReader.GetIDFromAPIKey(ctx.Request.Context(), domain.APIKey(authHeader[apiAuthPrefixLength:]))

		if err != nil {
			_ = ctx.AbortWithError(http.StatusUnauthorized, errUnauthorized)
			return
		}

		// Attach the user id to the context passed down in every usecases.
		ctx.Request = ctx.Request.WithContext(domain.WithUserID(ctx.Request.Context(), id))

		ctx.Next()
	}
}

// Not found without a cookie, or when its session has ended.
func (s *server) cookieSession(ctx *gin.Context) (domain.Session, error) {
	token, _ := sessions.Default(ctx).Get(userSessionKey).(string)

	if token == "" {
		return domain.Session{}, apperr.ErrNotFound
	}

	return s.sessionsStore.GetSessionByToken(ctx.Request.Context(), domain.SessionToken(token))
}

func (s *server) requestLogger(ctx *gin.Context) {
	defer func(start time.Time, c *gin.Context) {
		path := c.Request.URL.Path
		raw := c.Request.URL.RawQuery

		if raw != "" {
			path = path + "?" + raw
		}

		s.logger.Debugw(path,
			"status", c.Writer.Status(),
			"method", c.Request.Method,
			"elapsed", time.Since(start))
	}(time.Now(), ctx)

	ctx.Next()
}

func (s *server) recoverer(ctx *gin.Context) {
	defer func() {
		if err := recover(); err != nil {
			asErr, ok := err.(error)

			if !ok {
				asErr = fmt.Errorf("%v", err)
			}

			httputils.HandleError(s, ctx, asErr)
		}
	}()

	ctx.Next()
}
