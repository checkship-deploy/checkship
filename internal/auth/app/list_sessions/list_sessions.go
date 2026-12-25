package list_sessions

import (
	"time"

	"github.com/checkship-deploy/checkship/pkg/bus"
)

type (
	// Retrieve where a user is signed in, last used first.
	Query struct {
		bus.Query[[]Session]

		UserID  string `json:"-"`
		Current string `json:"-"` // The session asking.
	}

	Session struct {
		ID         string    `json:"id"`
		IsCurrent  bool      `json:"is_current"`
		Browser    string    `json:"browser"` // Empty when unknown, such as a script.
		System     string    `json:"system"`  // Same.
		IsMobile   bool      `json:"is_mobile"`
		CreatedAt  time.Time `json:"created_at"`
		LastSeenAt time.Time `json:"last_seen_at"`
		ExpiresAt  time.Time `json:"expires_at"` // If it isn't used until then.
	}
)

func (Query) Name_() string { return "auth.query.list_sessions" }
