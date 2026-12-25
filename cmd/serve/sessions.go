package serve

import (
	"context"
	"errors"
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/app/end_other_sessions"
	"github.com/checkship-deploy/checkship/internal/auth/app/end_session"
	"github.com/checkship-deploy/checkship/internal/auth/app/get_profile"
	"github.com/checkship-deploy/checkship/internal/auth/app/list_sessions"
	"github.com/checkship-deploy/checkship/internal/auth/app/login"
	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/bus"
	httputils "github.com/checkship-deploy/checkship/pkg/http"
	"github.com/gin-contrib/sessions"
	"github.com/gin-contrib/sessions/cookie"
	"github.com/gin-gonic/gin"
)

// How often a live stream checks that its device is still signed in.
const streamSessionCheck = 30 * time.Second

// The cookie lasts as long as a session can: the sessions table decides when it really ends.
func newCookieStore(options ServerOptions) cookie.Store {
	maxAge := int(domain.SessionLifetime.Seconds())
	store := cookie.NewStore(options.Secret())

	store.Options(sessions.Options{
		MaxAge:   maxAge,
		Secure:   options.IsSecure(),
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})

	// The signature has its own age limit, 30 days by default, which Options doesn't change.
	store.(interface{ MaxAge(int) }).MaxAge(maxAge)

	return store
}

func setSessionCookie(ctx *gin.Context, token domain.SessionToken) error {
	sess := sessions.Default(ctx)
	sess.Set(userSessionKey, string(token))

	return sess.Save()
}

func (s *server) createSessionHandler() gin.HandlerFunc {
	return httputils.Bind(s, func(ctx *gin.Context, cmd login.Command) error {
		context := ctx.Request.Context()
		cmd.UserAgent = ctx.Request.UserAgent()
		result, err := bus.Send(s.bus, context, cmd)

		if err != nil {
			return passwordError(ctx, err)
		}

		if err = setSessionCookie(ctx, result.Token); err != nil {
			return err
		}

		user, err := bus.Send(s.bus, context, get_profile.Query{
			ID: result.UserID,
		})

		if err != nil {
			return err
		}

		return httputils.Created(s, ctx, user, "/api/v1/profile")
	})
}

func (s *server) deleteSessionHandler() gin.HandlerFunc {
	return httputils.Send(s, func(ctx *gin.Context) error {
		// Already ended from another device: signed out all the same.
		if err := s.endSession(ctx, string(domain.CurrentSession(ctx.Request.Context()))); err != nil && !errors.Is(err, apperr.ErrNotFound) {
			return err
		}

		sess := sessions.Default(ctx)

		sess.Clear()

		if err := sess.Save(); err != nil {
			return err
		}

		return httputils.NoContent(ctx)
	})
}

func (s *server) listSessionsHandler() gin.HandlerFunc {
	return httputils.Send(s, func(ctx *gin.Context) error {
		c := ctx.Request.Context()
		devices, err := bus.Send(s.bus, c, list_sessions.Query{
			UserID:  string(domain.CurrentUser(c).MustGet()),
			Current: string(domain.CurrentSession(c)),
		})

		if err != nil {
			return err
		}

		return httputils.Ok(ctx, devices)
	})
}

func (s *server) endSessionHandler() gin.HandlerFunc {
	return httputils.Send(s, func(ctx *gin.Context) error {
		if err := s.endSession(ctx, ctx.Param("id")); err != nil {
			return err
		}

		return httputils.NoContent(ctx)
	})
}

func (s *server) endOtherSessionsHandler() gin.HandlerFunc {
	return httputils.Send(s, func(ctx *gin.Context) error {
		c := ctx.Request.Context()

		if _, err := bus.Send(s.bus, c, end_other_sessions.Command{
			UserID:  string(domain.CurrentUser(c).MustGet()),
			Current: string(domain.CurrentSession(c)),
		}); err != nil {
			return err
		}

		return httputils.NoContent(ctx)
	})
}

func (s *server) endSession(ctx *gin.Context, id string) error {
	c := ctx.Request.Context()
	_, err := bus.Send(s.bus, c, end_session.Command{
		UserID: string(domain.CurrentUser(c).MustGet()),
		ID:     id,
	})

	return err
}

// Answers 429 with the seconds to wait after too many wrong passwords. Other errors are returned.
func passwordError(ctx *gin.Context, err error) error {
	var tooMany domain.TooManyAttempts

	if !errors.As(err, &tooMany) {
		return err
	}

	ctx.Header("Retry-After", strconv.Itoa(int(math.Ceil(tooMany.Wait.Seconds()))))
	ctx.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"code": tooMany.Error()})

	return nil
}

// Ends a live stream soon after its device was signed out: a stream is one long request, which
// is only authenticated when it starts.
func (s *server) whileSignedIn(every time.Duration) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		id := domain.CurrentSession(ctx.Request.Context())

		if id == "" { // An API key.
			ctx.Next()
			return
		}

		c, cancel := context.WithCancel(ctx.Request.Context())
		defer cancel()
		ctx.Request = ctx.Request.WithContext(c)

		go func() {
			ticker := time.NewTicker(every)
			defer ticker.Stop()

			for {
				select {
				case <-c.Done():
					return
				case <-ticker.C:
					// On a database error, the stream goes on: the next check will tell.
					if signedIn, err := s.sessionsStore.HasSession(c, id); err == nil && !signedIn {
						cancel()
						return
					}
				}
			}
		}()

		ctx.Next()
	}
}
