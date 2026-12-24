package domain

import (
	"context"

	"github.com/checkship-deploy/checkship/pkg/monad"
)

type contextKey string

const (
	currentUserContextKey    contextKey = "current-user"
	currentSessionContextKey contextKey = "current-session"
)

// Attach the given UserID to the given context. Will be used everywhere when trying
// to determine which user is currently executing an action.
func WithUserID(ctx context.Context, uid UserID) context.Context {
	return context.WithValue(ctx, currentUserContextKey, uid)
}

// Retrieve the current user attached to the given context if any.
func CurrentUser(ctx context.Context) (m monad.Maybe[UserID]) {
	val := ctx.Value(currentUserContextKey)

	if val == nil {
		return m
	}

	m.Set(val.(UserID))

	return m
}

// Attach the session used to sign in. There is none when an API key was used.
func WithSessionID(ctx context.Context, id SessionID) context.Context {
	return context.WithValue(ctx, currentSessionContextKey, id)
}

// Retrieve the current session, empty when the request used an API key.
func CurrentSession(ctx context.Context) SessionID {
	id, _ := ctx.Value(currentSessionContextKey).(SessionID)

	return id
}
