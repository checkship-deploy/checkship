package domaincheck

import (
	"context"
	"crypto/x509"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"syscall"
	"testing"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/app/check_app_domains"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"golang.org/x/net/dns/dnsmessage"
)

const (
	target    = "203.0.113.10"
	oldServer = "198.51.100.7"
	publicNS  = "1.0.0.53"
	localDNS  = "192.0.2.53" // Of checkship's server
)

// Answers DNS questions as the server at an address would, and records who was asked.
type fakeDNS struct {
	answers       map[string][]dnsmessage.ResourceBody // By server
	notAuthority  bool
	asked         []string
	ttl, negative uint32
}

func (f *fakeDNS) exchange(_ context.Context, server string, packet []byte) ([]byte, error) {
	f.asked = append(f.asked, server)
	bodies, found := f.answers[server]

	if !found {
		return nil, errors.New("timeout")
	}

	var msg dnsmessage.Message
	if err := msg.Unpack(packet); err != nil {
		return nil, err
	}

	question := msg.Questions[0]
	msg.Response = true
	msg.Authoritative = !msg.RecursionDesired && !f.notAuthority

	for _, body := range bodies {
		header := dnsmessage.ResourceHeader{Name: question.Name, Class: dnsmessage.ClassINET, TTL: f.ttl}

		switch body.(type) {
		case *dnsmessage.AResource:
			if question.Type != dnsmessage.TypeA {
				continue
			}
		case *dnsmessage.AAAAResource:
			if question.Type != dnsmessage.TypeAAAA {
				continue
			}
		}

		msg.Answers = append(msg.Answers, dnsmessage.Resource{Header: header, Body: body})
	}

	if len(msg.Answers) == 0 {
		msg.Authorities = append(msg.Authorities, dnsmessage.Resource{
			Header: dnsmessage.ResourceHeader{Name: question.Name, Class: dnsmessage.ClassINET, TTL: 3600},
			Body:   &dnsmessage.SOAResource{NS: question.Name, MBox: question.Name, MinTTL: f.negative},
		})
	}

	return msg.Pack()
}

func a(ip string) dnsmessage.ResourceBody {
	return &dnsmessage.AResource{A: [4]byte(net.ParseIP(ip).To4())}
}

func alias(name string) dnsmessage.ResourceBody {
	return &dnsmessage.CNAMEResource{CNAME: dnsmessage.MustNewName(name)}
}

func Test_LiveCheck(t *testing.T) {
	ctx := context.Background()
	expected := []net.IP{net.ParseIP(target), net.ParseIP("2001:db8::10")}

	// Everything connects to a TLS server valid for example.com, except the addresses in refused
	arrange := func(t *testing.T, r *fakeResolver, dns *fakeDNS, status int, refused map[string]error) (*Checker, *[]string) {
		server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Location", "https://elsewhere.example.net/")
			w.WriteHeader(status)
		}))
		t.Cleanup(server.Close)
		roots := x509.NewCertPool()
		roots.AddCert(server.Certificate())
		dialed := &[]string{}

		return &Checker{
			resolver: r,
			caa:      noCAA,
			exchange: dns.exchange,
			servers:  func() ([]string, error) { return []string{localDNS}, nil },
			roots:    roots,
			now:      time.Now,
			cache:    make(map[string]cached),
			dial: func(ctx context.Context, network, address string) (net.Conn, error) {
				*dialed = append(*dialed, address)

				if err, isRefused := refused[address]; isRefused {
					return nil, &net.OpError{Op: "dial", Err: err}
				}

				var d net.Dialer
				return d.DialContext(ctx, network, server.Listener.Addr().String())
			},
		}, dialed
	}

	zone := func(hostname string, addresses ...string) *fakeResolver {
		r := &fakeResolver{
			ips: map[string][]string{"ns1.example-dns.net.": {publicNS}},
			ns:  map[string][]string{"example.com": {"ns1.example-dns.net."}},
		}
		if len(addresses) > 0 {
			r.ips[hostname] = addresses
		}
		return r
	}

	t.Run("should believe the domain's nameservers over an old answer, and say how long it lasts", func(t *testing.T) {
		dns := &fakeDNS{ttl: 240, answers: map[string][]dnsmessage.ResourceBody{publicNS: {a(target)}, localDNS: {a(oldServer)}}}
		c, _ := arrange(t, zone("example.com", oldServer), dns, 200, nil)

		status := c.Check(ctx, "example.com", "shop.apps.example.net", expected, true)

		assert.Equal(t, check_app_domains.DnsPointsHere, status.Dns)
		assert.DeepEqual(t, []string{target}, status.Addresses)
		assert.Equal(t, 240, status.Propagating)
		assert.Equal(t, check_app_domains.CertificateOk, status.Certificate)
	})

	t.Run("should see a record created a moment ago while the resolver remembers there was none", func(t *testing.T) {
		dns := &fakeDNS{ttl: 60, negative: 900, answers: map[string][]dnsmessage.ResourceBody{publicNS: {a(target)}, localDNS: {}}}
		c, _ := arrange(t, zone("example.com"), dns, 200, nil)

		status := c.Check(ctx, "example.com", "shop.apps.example.net", expected, true)

		assert.Equal(t, check_app_domains.DnsPointsHere, status.Dns)
		assert.Equal(t, 900, status.Propagating)
	})

	t.Run("should see a record that was just deleted", func(t *testing.T) {
		dns := &fakeDNS{ttl: 60, answers: map[string][]dnsmessage.ResourceBody{publicNS: {}, localDNS: {a(target)}}}
		c, dialed := arrange(t, zone("example.com", target), dns, 200, nil)

		status := c.Check(ctx, "example.com", "shop.apps.example.net", expected, true)

		assert.Equal(t, check_app_domains.DnsNoRecord, status.Dns)
		assert.DeepEqual(t, []string{}, status.Addresses)
		assert.HasLength(t, 0, *dialed)
	})

	t.Run("should follow an alias to the target's address", func(t *testing.T) {
		dns := &fakeDNS{ttl: 60, answers: map[string][]dnsmessage.ResourceBody{publicNS: {alias("shop.apps.example.net.")}, localDNS: {a(oldServer)}}}
		c, _ := arrange(t, zone("shop.example.com", oldServer), dns, 200, nil)

		status := c.Check(ctx, "shop.example.com", "shop.apps.example.net", expected, true)

		// The alias's own address isn't known here, so there is nothing to point at yet
		assert.Equal(t, check_app_domains.DnsNoRecord, status.Dns)

		r := zone("shop.example.com", oldServer)
		r.ips["shop.apps.example.net"] = []string{target}
		c, _ = arrange(t, r, dns, 200, nil)

		assert.Equal(t, check_app_domains.DnsPointsHere, c.Check(ctx, "shop.example.com", "shop.apps.example.net", expected, true).Dns)
	})

	t.Run("should say nothing of the caches when both agree", func(t *testing.T) {
		dns := &fakeDNS{ttl: 60, answers: map[string][]dnsmessage.ResourceBody{publicNS: {a(target)}, localDNS: {a(target)}}}
		c, _ := arrange(t, zone("example.com", target), dns, 200, nil)

		assert.Equal(t, 0, c.Check(ctx, "example.com", "shop.apps.example.net", expected, true).Propagating)
		assert.DeepEqual(t, []string{publicNS, publicNS}, dns.asked) // A and AAAA
	})

	t.Run("should keep to the resolver when the network answers in place of the nameservers", func(t *testing.T) {
		dns := &fakeDNS{ttl: 60, notAuthority: true, answers: map[string][]dnsmessage.ResourceBody{publicNS: {a(oldServer)}}}
		c, _ := arrange(t, zone("example.com", target), dns, 200, nil)

		assert.Equal(t, check_app_domains.DnsPointsHere, c.Check(ctx, "example.com", "shop.apps.example.net", expected, true).Dns)
	})

	t.Run("should never ask a nameserver on an address that isn't public", func(t *testing.T) {
		for _, address := range []string{
			"127.0.0.1", "10.0.0.1", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.100.100.200", "168.63.129.16",
			"0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:a00:1::", "224.0.0.1", "255.255.255.255",
		} {
			dns := &fakeDNS{answers: map[string][]dnsmessage.ResourceBody{address: {a(target)}}}
			r := zone("example.com", oldServer)
			r.ips["ns1.example-dns.net."] = []string{address}
			c, _ := arrange(t, r, dns, 200, nil)

			assert.Equal(t, check_app_domains.DnsPointsElsewhere, c.Check(ctx, "example.com", "shop.apps.example.net", expected, true).Dns, address)
			assert.HasLength(t, 0, dns.asked, address)
		}
	})

	t.Run("should tell when only some addresses are the target's", func(t *testing.T) {
		c, dialed := arrange(t, zone("example.com", target, "2001:db8::bad"), &fakeDNS{}, 200, nil)

		status := c.Check(ctx, "example.com", "shop.apps.example.net", expected, true)

		assert.Equal(t, check_app_domains.DnsPointsPartly, status.Dns)
		assert.DeepEqual(t, []string{target + ":80", target + ":443"}, *dialed) // Never the other one
	})

	t.Run("should report the worst certificate of the target's addresses", func(t *testing.T) {
		v6 := "[2001:db8::10]:443"

		c, _ := arrange(t, zone("example.com", target, "2001:db8::10"), &fakeDNS{}, 200, map[string]error{v6: syscall.ECONNREFUSED})
		status := c.Check(ctx, "example.com", "shop.apps.example.net", expected, true)
		assert.Equal(t, check_app_domains.CertificateUnreachable, status.Certificate)
		assert.Zero(t, status.ExpiresAt)

		// This server has no IPv6 itself, which says nothing of the target
		c, _ = arrange(t, zone("example.com", target, "2001:db8::10"), &fakeDNS{}, 200, map[string]error{v6: syscall.ENETUNREACH})
		assert.Equal(t, check_app_domains.CertificateOk, c.Check(ctx, "example.com", "shop.apps.example.net", expected, true).Certificate)
	})

	t.Run("should tell when port 80 is closed", func(t *testing.T) {
		c, _ := arrange(t, zone("example.com", target), &fakeDNS{}, 200, map[string]error{target + ":80": syscall.ECONNREFUSED})

		status := c.Check(ctx, "example.com", "shop.apps.example.net", expected, true)

		assert.Equal(t, check_app_domains.PortClosed, status.HttpPort)
		assert.Equal(t, check_app_domains.CertificateOk, status.Certificate)
	})

	t.Run("should tell when a certificate should have been renewed", func(t *testing.T) {
		c, _ := arrange(t, zone("example.com", target), &fakeDNS{}, 200, nil)
		expiry := *c.Check(ctx, "example.com", "shop.apps.example.net", expected, true).ExpiresAt

		c.now = func() time.Time { return expiry.Add(-13 * 24 * time.Hour) }
		assert.Equal(t, check_app_domains.CertificateExpiring, c.checkCertificate(ctx, "example.com", net.ParseIP(target)).state)

		c.now = func() time.Time { return expiry.Add(-15 * 24 * time.Hour) }
		assert.Equal(t, check_app_domains.CertificateOk, c.checkCertificate(ctx, "example.com", net.ParseIP(target)).state)
	})

	t.Run("should tell when Cloudflare can't reach the target", func(t *testing.T) {
		for code, edge := range map[int]string{
			200: check_app_domains.EdgeOk,
			302: check_app_domains.EdgeOk, // Not followed
			403: check_app_domains.EdgeOk,
			502: check_app_domains.EdgeOk, // The proxy of the target answers it too
			521: check_app_domains.EdgeUnreachable,
			530: check_app_domains.EdgeUnreachable,
		} {
			c, dialed := arrange(t, zone("example.com", "104.21.67.99"), &fakeDNS{}, code, nil)

			assert.Equal(t, edge, c.Check(ctx, "example.com", "shop.apps.example.net", expected, false).Edge, code)
			assert.DeepEqual(t, []string{"104.21.67.99:443"}, *dialed, code)
		}

		c, _ := arrange(t, zone("example.com", "104.21.67.99"), &fakeDNS{}, 200, map[string]error{"104.21.67.99:443": syscall.ETIMEDOUT})
		assert.Equal(t, check_app_domains.EdgeUnknown, c.Check(ctx, "example.com", "shop.apps.example.net", expected, false).Edge)
	})

	t.Run("should not remember a check that was given up", func(t *testing.T) {
		c, _ := arrange(t, zone("example.com", target), &fakeDNS{}, 200, nil)
		gone, cancel := context.WithCancel(ctx)
		cancel()

		assert.Equal(t, check_app_domains.CertificateUnreachable, c.Check(gone, "example.com", "shop.apps.example.net", expected, true).Certificate)
		assert.Equal(t, check_app_domains.CertificateOk, c.Check(ctx, "example.com", "shop.apps.example.net", expected, true).Certificate)
	})

	t.Run("should forget the names nobody asks for anymore", func(t *testing.T) {
		c, _ := arrange(t, &fakeResolver{}, &fakeDNS{}, 200, nil)
		now := time.Now()
		c.now = func() time.Time { return now }

		c.Check(ctx, "one.example.com", "shop.apps.example.net", expected, false)
		now = now.Add(time.Minute)
		c.Check(ctx, "two.example.com", "shop.apps.example.net", expected, false)

		assert.Equal(t, 1, len(c.cache))
	})
}
