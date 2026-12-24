// Package attempts slows password guessing down. It lives in memory: restarting checkship
// forgets everything, which only gives a few more tries.
package attempts

import (
	"crypto/sha256"
	"sync"
	"time"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
)

const (
	freeTries   = 5
	wait        = time.Minute
	forgetAfter = 15 * time.Minute
	maxKeys     = 10_000
)

type (
	tries struct {
		count        int
		last         time.Time
		blockedUntil time.Time
	}

	limiter struct {
		mu   sync.Mutex
		now  func() time.Time
		keys map[[sha256.Size]byte]*tries // Hashed: keys come from outside and can have any size.
	}
)

func New(now func() time.Time) domain.Attempts {
	return &limiter{now: now, keys: map[[sha256.Size]byte]*tries{}}
}

func (l *limiter) Take(key string) error {
	l.mu.Lock()
	defer l.mu.Unlock()

	var (
		now  = l.now()
		hash = sha256.Sum256([]byte(key))
	)

	t, found := l.keys[hash]

	if found && now.Before(t.blockedUntil) {
		return domain.TooManyAttempts{Wait: t.blockedUntil.Sub(now)}
	}

	if !found || now.Sub(t.last) > forgetAfter {
		l.makeRoom(now)
		t = &tries{}
		l.keys[hash] = t
	}

	t.count++
	t.last = now

	// Each try after the free ones costs a wait. A right one clears it.
	if t.count >= freeTries {
		t.blockedUntil = now.Add(wait)
	}

	return nil
}

func (l *limiter) Clear(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()

	delete(l.keys, sha256.Sum256([]byte(key)))
}

func (l *limiter) makeRoom(now time.Time) {
	if len(l.keys) < maxKeys {
		return
	}

	for hash, t := range l.keys {
		if now.Sub(t.last) > forgetAfter {
			delete(l.keys, hash)
		}
	}

	// Still full, so someone sends many different emails: any of them can go.
	for hash := range l.keys {
		if len(l.keys) < maxKeys {
			return
		}

		delete(l.keys, hash)
	}
}
