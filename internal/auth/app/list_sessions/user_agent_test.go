package list_sessions_test

import (
	"testing"

	"github.com/checkship-deploy/checkship/internal/auth/app/list_sessions"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

func Test_ParseUserAgent(t *testing.T) {
	tests := []struct {
		userAgent, browser, system string
		isMobile                   bool
	}{
		{"Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0", "Firefox", "Linux", false},
		{"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36", "Chrome", "Windows", false},
		{"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36 Edg/146.0.0.0", "Edge", "Windows", false},
		{"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15", "Safari", "macOS", false},
		{"Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1", "Safari", "iPhone", true},
		{"Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/146.0 Mobile/15E148 Safari/604.1", "Chrome", "iPhone", true},
		{"Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36", "Chrome", "Android", true},
		{"curl/8.17.0", "", "", false},
		{"", "", "", false},
	}

	for _, test := range tests {
		t.Run(test.userAgent, func(t *testing.T) {
			browser, system, isMobile := list_sessions.ParseUserAgent(test.userAgent)

			assert.Equal(t, test.browser, browser)
			assert.Equal(t, test.system, system)
			assert.Equal(t, test.isMobile, isMobile)
		})
	}
}
