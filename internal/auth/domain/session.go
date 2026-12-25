package domain

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"time"

	"github.com/checkship-deploy/checkship/pkg/id"
)

const (
	SessionIdleTime = 14 * 24 * time.Hour // A session that isn't used for this long has ended.
	SessionLifetime = 90 * 24 * time.Hour // And so has one this old, even in use.

	sessionTokenBytes   = 32
	sessionSeenEvery    = 5 * time.Minute // How precise LastSeenAt is, to not write on every request.
	sessionMaxUserAgent = 400
)

type (
	SessionID        string
	SessionToken     string // What the cookie holds. Never stored.
	SessionTokenHash string

	// A device where a user is signed in.
	Session struct {
		ID         SessionID
		UserID     UserID
		TokenHash  SessionTokenHash
		UserAgent  string
		CreatedAt  time.Time
		LastSeenAt time.Time
	}

	SessionsReader interface {
		// Ended and expired sessions are not found.
		GetSessionByToken(context.Context, SessionToken) (Session, error)
		HasSession(context.Context, SessionID) (bool, error)
	}

	SessionsWriter interface {
		// Also removes the expired ones.
		AddSession(context.Context, Session) error
		MarkSessionSeen(context.Context, SessionID, time.Time) error
		// Gives the session a new token: the previous one stops working.
		RenewSession(context.Context, SessionID, SessionTokenHash) error
		// Not found when it isn't one of this user.
		EndSession(context.Context, UserID, SessionID) error
		EndSessions(ctx context.Context, user UserID, except ...SessionID) error
	}
)

// Starts a session for the given user. The token goes in the cookie, the session only knows its hash.
func NewSession(user UserID, userAgent string) (Session, SessionToken) {
	token := NewSessionToken()
	now := time.Now().UTC()

	if len(userAgent) > sessionMaxUserAgent {
		userAgent = userAgent[:sessionMaxUserAgent]
	}

	return Session{
		ID:         id.New[SessionID](),
		UserID:     user,
		TokenHash:  token.Hash(),
		UserAgent:  userAgent,
		CreatedAt:  now,
		LastSeenAt: now,
	}, token
}

func NewSessionToken() SessionToken {
	value := make([]byte, sessionTokenBytes)
	_, _ = rand.Read(value) // Never returns an error.

	return SessionToken(base64.RawURLEncoding.EncodeToString(value))
}

// A fast hash is enough: unlike a password, the token is random and can't be guessed.
func (t SessionToken) Hash() SessionTokenHash {
	sum := sha256.Sum256([]byte(t))

	return SessionTokenHash(hex.EncodeToString(sum[:]))
}

// Should LastSeenAt be written again?
func (s Session) IsSeenAgain(now time.Time) bool {
	return now.Sub(s.LastSeenAt) >= sessionSeenEvery
}
