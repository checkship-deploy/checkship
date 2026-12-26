package domaincheck

import (
	"context"
	"errors"
	"math/rand/v2"
	"net"
	"net/netip"
	"strings"
	"time"

	"golang.org/x/net/dns/dnsmessage"
)

const (
	authoritativeTimeout = 2 * time.Second // For one nameserver, both questions
	maxNameservers       = 2               // Asked before giving up
	maxPropagating       = 24 * time.Hour  // Resolvers don't keep an answer longer than about a day
)

var errNotAuthoritative = errors.New("not an authoritative answer")

type (
	// Sends one DNS question to a server (an IP address), over UDP.
	exchanger func(ctx context.Context, server string, packet []byte) ([]byte, error)

	// What one DNS answer says of a name.
	addressAnswer struct {
		ips           []net.IP
		cname         string // Where the name's aliases end, when it has some
		ttl           uint32 // Seconds the answer may still be kept, the shortest of its records
		authoritative bool
	}
)

// Asks the nameservers of the domain itself where it points, so a record that was just changed
// shows at once instead of when the caches in between forget the old one. The second value is
// false when they couldn't be asked: outgoing DNS blocked or redirected, nameservers on addresses
// that aren't public.
func (c *Checker) askNameservers(ctx context.Context, hostname string, servers []*net.NS) (addressAnswer, bool) {
	asked := 0

	for _, server := range servers {
		if asked == maxNameservers {
			break
		}

		address, found := c.nameserverAddress(ctx, server.Host)

		if !found {
			continue
		}

		asked++

		if answer, err := c.askNameserver(ctx, address, hostname); err == nil {
			return answer, true
		}
	}

	return addressAnswer{}, false
}

func (c *Checker) askNameserver(ctx context.Context, server, hostname string) (addressAnswer, error) {
	ctx, cancel := context.WithTimeout(ctx, authoritativeTimeout)
	defer cancel()

	var all addressAnswer

	for _, kind := range []dnsmessage.Type{dnsmessage.TypeA, dnsmessage.TypeAAAA} {
		answer, err := c.ask(ctx, server, hostname, kind, false)

		if err != nil {
			return addressAnswer{}, err
		}

		// Some networks answer DNS questions themselves, whoever they were for
		if !answer.authoritative {
			return addressAnswer{}, errNotAuthoritative
		}

		all.ips = append(all.ips, answer.ips...)
		all.cname = answer.cname
	}

	if len(all.ips) > 0 || all.cname == "" {
		return all, nil
	}

	// An alias to a name these servers know nothing about
	addrs, err := c.resolver.LookupIPAddr(ctx, all.cname)

	if err != nil && !isNotFound(err) {
		return addressAnswer{}, err
	}

	all.ips = ips(addrs)

	return all, nil
}

// Nameservers come from the DNS of a domain anyone may type: never one on a private address.
// IPv4 first, since a container often has no IPv6.
func (c *Checker) nameserverAddress(ctx context.Context, host string) (string, bool) {
	ctx, cancel := context.WithTimeout(ctx, lookupTimeout)
	defer cancel()

	addrs, err := c.resolver.LookupIPAddr(ctx, host)

	if err != nil {
		return "", false
	}

	var v6 string

	for _, ip := range ips(addrs) {
		if !isPublic(ip) {
			continue
		}

		if ip.To4() != nil {
			return ip.String(), true
		}

		if v6 == "" {
			v6 = ip.String()
		}
	}

	return v6, v6 != ""
}

// How long the resolver may still give the answer it has for a name, in seconds. 0 when unknown.
func (c *Checker) secondsLeft(ctx context.Context, hostname string) int {
	ctx, cancel := context.WithTimeout(ctx, lookupTimeout)
	defer cancel()

	servers, err := c.servers()

	if err != nil {
		return 0
	}

	for _, server := range servers {
		if answer, err := c.ask(ctx, server, hostname, dnsmessage.TypeA, true); err == nil {
			return int(min(answer.ttl, uint32(maxPropagating/time.Second)))
		}
	}

	return 0
}

func (c *Checker) ask(ctx context.Context, server, hostname string, kind dnsmessage.Type, recursive bool) (addressAnswer, error) {
	name, err := dnsmessage.NewName(strings.TrimSuffix(hostname, ".") + ".")

	if err != nil {
		return addressAnswer{}, err
	}

	id := uint16(rand.Uint32())
	msg := dnsmessage.Message{
		Header:    dnsmessage.Header{ID: id, RecursionDesired: recursive},
		Questions: []dnsmessage.Question{{Name: name, Type: kind, Class: dnsmessage.ClassINET}},
	}
	packet, err := msg.Pack()

	if err != nil {
		return addressAnswer{}, err
	}

	raw, err := c.exchange(ctx, server, packet)

	if err != nil {
		return addressAnswer{}, err
	}

	return parseAddresses(raw, id)
}

func parseAddresses(raw []byte, id uint16) (addressAnswer, error) {
	var msg dnsmessage.Message

	if err := msg.Unpack(raw); err != nil {
		return addressAnswer{}, err
	}

	if err := checkHeader(msg.Header, id); err != nil {
		return addressAnswer{}, err
	}

	answer := addressAnswer{authoritative: msg.Authoritative}

	keep := func(ttl uint32) {
		if answer.ttl == 0 || ttl < answer.ttl {
			answer.ttl = ttl
		}
	}

	for _, record := range msg.Answers {
		switch body := record.Body.(type) {
		case *dnsmessage.AResource:
			answer.ips = append(answer.ips, net.IP(body.A[:]))
		case *dnsmessage.AAAAResource:
			answer.ips = append(answer.ips, net.IP(body.AAAA[:]))
		case *dnsmessage.CNAMEResource:
			answer.cname = strings.TrimSuffix(body.CNAME.String(), ".")
		default:
			continue
		}

		keep(record.Header.TTL)
	}

	// "No such name" is kept too, for as long as the zone says (RFC 2308)
	if len(answer.ips) == 0 {
		for _, record := range msg.Authorities {
			if soa, ok := record.Body.(*dnsmessage.SOAResource); ok {
				keep(min(record.Header.TTL, soa.MinTTL))
			}
		}
	}

	return answer, nil
}

// Networks that aren't the internet, besides those net/netip already tells apart.
var specialRanges = mustParseCIDRs(
	"0.0.0.0/8",
	"100.64.0.0/10",    // Shared by the customers of a provider, and some clouds' own services
	"168.63.129.16/32", // Azure's own services
	"192.0.0.0/24",
	"198.18.0.0/15",
	"240.0.0.0/4",
	"64:ff9b::/96", // These hold an IPv4 address, which may be a private one
	"64:ff9b:1::/48",
	"2002::/16",
)

func isPublic(ip net.IP) bool {
	addr, ok := netip.AddrFromSlice(ip)

	if !ok {
		return false
	}

	addr = addr.Unmap()

	if !addr.IsGlobalUnicast() || addr.IsPrivate() {
		return false
	}

	for _, special := range specialRanges {
		if special.Contains(ip) {
			return false
		}
	}

	return true
}
