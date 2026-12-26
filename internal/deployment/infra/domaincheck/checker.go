// Package domaincheck looks custom domains up (seelf#5): where their DNS points, whether a CAA
// record forbids Let's Encrypt, and which certificate the target serves for them.
//
// Safety: the domains are typed by someone, saved or not, so the check must not be a way to reach
// other hosts (server-side request forgery, DNS rebinding). It only ever contacts, by IP address:
//
//   - the server's own DNS resolvers;
//   - the domain's nameservers, one DNS question at a time over UDP, on public addresses only;
//   - the target's own addresses (the ones its default address resolves to): a connection to
//     port 80 that sends nothing, and a TLS handshake on port 443 with the domain as SNI;
//   - Cloudflare's published addresses, when the domain resolves to them only: a HEAD request
//     for the domain, whose redirections aren't followed.
//
// A domain that resolves anywhere else is never connected to.
package domaincheck

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"net"
	"slices"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/app/check_app_domains"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
)

const (
	lookupTimeout    = 3 * time.Second
	handshakeTimeout = 5 * time.Second
	expiresSoon      = 14 * 24 * time.Hour
	cacheFor         = 5 * time.Second // Enough for a page asking twice, and still live
)

type (
	resolver interface {
		LookupIPAddr(ctx context.Context, host string) ([]net.IPAddr, error)
		LookupCNAME(ctx context.Context, host string) (string, error)
		LookupNS(ctx context.Context, name string) ([]*net.NS, error)
	}

	Checker struct {
		resolver resolver
		caa      caaLookup
		exchange exchanger
		servers  func() ([]string, error) // The resolvers of this server
		dial     func(ctx context.Context, network, address string) (net.Conn, error)
		roots    *x509.CertPool // nil: the system roots
		now      func() time.Time

		mu    sync.Mutex
		cache map[string]cached
	}

	cached struct {
		status check_app_domains.DomainStatus
		until  time.Time
	}

	Option func(*Checker)
)

// Builds a checker using the system resolver, the nameservers of /etc/resolv.conf for CAA and
// the system's trusted roots.
func New(options ...Option) *Checker {
	dialer := &net.Dialer{Timeout: handshakeTimeout}
	c := &Checker{
		resolver: net.DefaultResolver,
		caa:      systemCAALookup,
		exchange: exchange,
		servers:  func() ([]string, error) { return nameservers("/etc/resolv.conf") },
		dial:     dialer.DialContext,
		now:      time.Now,
		cache:    make(map[string]cached),
	}

	for _, option := range options {
		option(c)
	}

	return c
}

func (c *Checker) Resolve(ctx context.Context, host string) []net.IP {
	ctx, cancel := context.WithTimeout(ctx, lookupTimeout)
	defer cancel()

	addrs, err := c.resolver.LookupIPAddr(ctx, host)

	if err != nil {
		return nil
	}

	return ips(addrs)
}

func (c *Checker) Check(
	ctx context.Context,
	hostname domain.Hostname,
	expectedHost string,
	expected []net.IP,
	https bool,
) check_app_domains.DomainStatus {
	key := string(hostname) + "|" + expectedHost + "|" + addressesKey(expected)

	if https {
		key += "|https"
	}

	c.mu.Lock()
	if entry, found := c.cache[key]; found && c.now().Before(entry.until) {
		c.mu.Unlock()
		return entry.status
	}
	c.mu.Unlock()

	status := c.check(ctx, hostname, expectedHost, expected, https)

	now := c.now()

	// Whoever asked is gone: the rest of the lookups failed for that reason only
	if ctx.Err() != nil {
		return status
	}

	c.mu.Lock()
	// Any name can be asked for: don't keep them all
	for old, entry := range c.cache {
		if !now.Before(entry.until) {
			delete(c.cache, old)
		}
	}
	c.cache[key] = cached{status: status, until: now.Add(cacheFor)}
	c.mu.Unlock()

	return status
}

func (c *Checker) check(
	ctx context.Context,
	hostname domain.Hostname,
	expectedHost string,
	expected []net.IP,
	https bool,
) check_app_domains.DomainStatus {
	status := check_app_domains.DomainStatus{
		Hostname:  string(hostname),
		Unicode:   hostname.Unicode(),
		Addresses: []string{},
	}

	// CAA, meanwhile: it needs nothing from the rest, which is a chain of lookups
	var (
		records []caaRecord
		caaErr  error
		caaDone = make(chan struct{})
	)

	go func() {
		defer close(caaDone)

		caaCtx, cancel := context.WithTimeout(ctx, lookupTimeout)
		defer cancel()

		records, caaErr = c.caa(caaCtx, string(hostname))
	}()

	// DNS
	lookupCtx, cancel := context.WithTimeout(ctx, lookupTimeout)
	addrs, err := c.resolver.LookupIPAddr(lookupCtx, string(hostname))
	cancel()

	found := ips(addrs)
	alias := c.aliasOf(ctx, hostname)

	if err != nil && !isNotFound(err) {
		status.Dns = check_app_domains.DnsUnknown
	} else {
		status.Dns = classify(found, alias, expectedHost, expected)
	}

	servers := c.zoneNameservers(ctx, hostname, alias != "")
	status.CloudflareDns = areCloudflare(servers)

	// What the domain's own nameservers say wins over what the resolver remembers. Not over a
	// failed lookup, though: with broken DNSSEC they do answer, but visitors and Let's Encrypt
	// get the same failure as the resolver.
	if status.Dns != check_app_domains.DnsUnknown {
		if current, answered := c.askNameservers(ctx, string(hostname), servers); answered {
			if dns := classify(current.ips, current.cname, expectedHost, expected); dns != status.Dns {
				status.Propagating = c.secondsLeft(ctx, string(hostname))
				status.Dns = dns
				found = current.ips
			}
		}
	}

	for _, ip := range found {
		status.Addresses = append(status.Addresses, ip.String())
	}

	<-caaDone

	if caaErr != nil {
		status.Caa = check_app_domains.CaaUnknown
	} else if caa := readCAA(records); caa.allowed {
		status.Caa = check_app_domains.CaaOk
		status.CaaAccount = caa.account
	} else {
		status.Caa = check_app_domains.CaaBlocks
		status.CaaIssuers = caa.issuers
		status.CaaMethods = caa.methods
	}

	// Connections, only where the package's comment says
	if status.Dns == check_app_domains.DnsBehindCloudflare {
		c.checkEdge(ctx, hostname, preferred(found), &status)
	} else if pinned := intersection(found, expected); https && len(pinned) > 0 {
		c.checkHttpPort(ctx, pinned, &status)
		c.checkCertificates(ctx, hostname, pinned, &status)
	}

	return status
}

// Where a domain with these addresses, or that ends up as an alias of another name, leads.
func classify(found []net.IP, alias, expectedHost string, expected []net.IP) string {
	here := len(intersection(found, expected))

	switch {
	case len(found) == 0:
		return check_app_domains.DnsNoRecord
	// First: a target behind Cloudflare too has its addresses, which say nothing of the target
	case allCloudflare(found):
		return check_app_domains.DnsBehindCloudflare
	case here == len(found), alias != "" && strings.EqualFold(alias, strings.TrimSuffix(expectedHost, ".")):
		return check_app_domains.DnsPointsHere
	case here > 0:
		return check_app_domains.DnsPointsPartly
	default:
		return check_app_domains.DnsPointsElsewhere
	}
}

// The nameservers of the zone the hostname is in: the closest ones at or above it.
func (c *Checker) zoneNameservers(ctx context.Context, hostname domain.Hostname, isAlias bool) []*net.NS {
	labels := strings.Split(string(hostname), ".")

	for i := 0; i < len(labels)-1; i++ {
		name := strings.Join(labels[i:], ".")

		// An alias can't be a zone, and asking for its nameservers gives those of the other name
		if i == 0 && isAlias {
			continue
		}

		lookupCtx, cancel := context.WithTimeout(ctx, lookupTimeout)
		servers, err := c.resolver.LookupNS(lookupCtx, name)
		cancel()

		if err == nil && len(servers) > 0 {
			return servers
		}
	}

	return nil
}

// The name a hostname ends up being an alias of (CNAME). Empty when it isn't one.
func (c *Checker) aliasOf(ctx context.Context, hostname domain.Hostname) string {
	ctx, cancel := context.WithTimeout(ctx, lookupTimeout)
	defer cancel()

	cname, err := c.resolver.LookupCNAME(ctx, string(hostname))
	cname = strings.TrimSuffix(cname, ".")

	if err != nil || strings.EqualFold(cname, string(hostname)) {
		return ""
	}

	return cname
}

// Whether nameservers are Cloudflare's (*.ns.cloudflare.com).
func areCloudflare(servers []*net.NS) bool {
	return slices.ContainsFunc(servers, func(server *net.NS) bool {
		return strings.HasSuffix(strings.TrimSuffix(strings.ToLower(server.Host), "."), ".ns.cloudflare.com")
	})
}

// Let's Encrypt proves a domain on port 80, and nowhere else. This is seen from checkship's
// server: a firewall in front of the target may still refuse others.
func (c *Checker) checkHttpPort(ctx context.Context, pinned []net.IP, status *check_app_domains.DomainStatus) {
	for _, ip := range pinned {
		dialCtx, cancel := context.WithTimeout(ctx, handshakeTimeout)
		conn, err := c.dial(dialCtx, "tcp", net.JoinHostPort(ip.String(), "80"))
		cancel()

		switch {
		case err == nil:
			conn.Close()

			if status.HttpPort == "" {
				status.HttpPort = check_app_domains.PortOpen
			}
		case !hasNoRoute(ip, err):
			status.HttpPort = check_app_domains.PortClosed
		}
	}
}

// Visitors may get any of the addresses: the worst certificate is the one to tell about.
func (c *Checker) checkCertificates(ctx context.Context, hostname domain.Hostname, pinned []net.IP, status *check_app_domains.DomainStatus) {
	worst := -1

	for _, ip := range pinned {
		seen := c.checkCertificate(ctx, hostname, ip)

		if rank := slices.Index(certificateRanks, seen.state); rank > worst {
			worst = rank
			status.Certificate = seen.state
			status.Issuer = seen.issuer
			status.ExpiresAt = seen.expiresAt
		}
	}
}

// From the best to the worst.
var certificateRanks = []string{
	check_app_domains.CertificateOk,
	check_app_domains.CertificateExpiring,
	check_app_domains.CertificateDefault,
	check_app_domains.CertificateUnreachable,
}

type certificateSeen struct {
	state     string // Empty when it can't be told from here
	issuer    string
	expiresAt *time.Time
}

// A TLS handshake to the pinned address, never a name: the address is one of the target's.
func (c *Checker) checkCertificate(ctx context.Context, hostname domain.Hostname, ip net.IP) certificateSeen {
	ctx, cancel := context.WithTimeout(ctx, handshakeTimeout)
	defer cancel()

	conn, err := c.dial(ctx, "tcp", net.JoinHostPort(ip.String(), "443"))

	if err != nil {
		if hasNoRoute(ip, err) {
			return certificateSeen{}
		}

		return certificateSeen{state: check_app_domains.CertificateUnreachable}
	}

	defer conn.Close()

	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	}

	client := tls.Client(conn, c.tlsConfig(hostname))
	err = client.HandshakeContext(ctx)

	var verifyErr *tls.CertificateVerificationError

	switch {
	case err == nil:
		seen := certificateSeen{state: check_app_domains.CertificateOk}

		if certs := client.ConnectionState().PeerCertificates; len(certs) > 0 {
			expires := certs[0].NotAfter
			seen.expiresAt = &expires
			seen.issuer = issuerName(certs[0])

			// The proxy renews a month before, so this close it has been failing for a while
			if expires.Sub(c.now()) < expiresSoon {
				seen.state = check_app_domains.CertificateExpiring
			}
		}

		return seen
	case errors.As(err, &verifyErr):
		// The proxy answered with a certificate that doesn't verify for this name: its own
		// default one, until Let's Encrypt issues the real one.
		return certificateSeen{state: check_app_domains.CertificateDefault}
	default:
		return certificateSeen{state: check_app_domains.CertificateUnreachable}
	}
}

func (c *Checker) tlsConfig(hostname domain.Hostname) *tls.Config {
	return &tls.Config{
		ServerName: string(hostname),
		RootCAs:    c.roots,
		MinVersion: tls.VersionTLS12,
	}
}

// Whether this server has no IPv6 to try an IPv6 address with, as in most containers. That says
// nothing of the address.
func hasNoRoute(ip net.IP, err error) bool {
	return ip.To4() == nil && (errors.Is(err, syscall.ENETUNREACH) || errors.Is(err, syscall.EADDRNOTAVAIL))
}

func issuerName(cert *x509.Certificate) string {
	if len(cert.Issuer.Organization) > 0 {
		return cert.Issuer.Organization[0]
	}

	return cert.Issuer.CommonName
}

func isNotFound(err error) bool {
	var dnsErr *net.DNSError
	return errors.As(err, &dnsErr) && dnsErr.IsNotFound
}

func ips(addrs []net.IPAddr) []net.IP {
	out := make([]net.IP, len(addrs))

	for i, addr := range addrs {
		out[i] = addr.IP
	}

	return out
}

// Addresses found for the domain that are also the target's, in the domain's order.
func intersection(found, expected []net.IP) []net.IP {
	var out []net.IP

	for _, ip := range found {
		for _, allowed := range expected {
			if ip.Equal(allowed) {
				out = append(out, ip)
				break
			}
		}
	}

	return out
}

func addressesKey(ips []net.IP) string {
	values := make([]string, len(ips))

	for i, ip := range ips {
		values[i] = ip.String()
	}

	return strings.Join(values, ",")
}
