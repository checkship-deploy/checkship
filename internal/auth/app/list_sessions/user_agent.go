package list_sessions

import "strings"

// What a browser puts in its user agent, and its name. The order matters: Edge and Opera also
// say Chrome, and Chrome also says Safari.
var (
	browsers = [][2]string{
		{"Edg", "Edge"}, {"OPR/", "Opera"}, {"SamsungBrowser/", "Samsung Internet"},
		{"Firefox/", "Firefox"}, {"FxiOS/", "Firefox"},
		{"Chrome/", "Chrome"}, {"CriOS/", "Chrome"}, {"Safari/", "Safari"},
	}

	systems = [][2]string{
		{"iPhone", "iPhone"}, {"iPad", "iPad"}, {"Android", "Android"},
		{"Windows", "Windows"}, {"Macintosh", "macOS"}, {"CrOS", "ChromeOS"}, {"Linux", "Linux"},
	}
)

// Reads the names out of a user agent, good enough to recognize one's own devices.
func ParseUserAgent(userAgent string) (browser, system string, isMobile bool) {
	browser, system = firstMatch(userAgent, browsers), firstMatch(userAgent, systems)

	return browser, system, system == "iPhone" || strings.Contains(userAgent, "Mobile")
}

func firstMatch(userAgent string, names [][2]string) string {
	for _, name := range names {
		if strings.Contains(userAgent, name[0]) {
			return name[1]
		}
	}

	return ""
}
