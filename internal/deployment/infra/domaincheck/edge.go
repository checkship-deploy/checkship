package domaincheck

import (
	"bufio"
	"context"
	"crypto/tls"
	"net"
	"net/http"

	"github.com/checkship-deploy/checkship/internal/deployment/app/check_app_domains"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
)

// Asks Cloudflare for the domain, as a visitor would, to tell whether it reaches the target: its
// address says nothing about that, and its certificate is fine even when nothing is behind.
//
// The given address must be one of Cloudflare's. It is the only one connected to: nothing is
// resolved again and redirections aren't followed.
func (c *Checker) checkEdge(ctx context.Context, hostname domain.Hostname, ip net.IP, status *check_app_domains.DomainStatus) {
	status.Edge = check_app_domains.EdgeUnknown

	ctx, cancel := context.WithTimeout(ctx, handshakeTimeout)
	defer cancel()

	conn, err := c.dial(ctx, "tcp", net.JoinHostPort(ip.String(), "443"))

	if err != nil {
		return
	}

	defer conn.Close()

	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	}

	client := tls.Client(conn, c.tlsConfig(hostname))

	if err = client.HandshakeContext(ctx); err != nil {
		return
	}

	if certs := client.ConnectionState().PeerCertificates; len(certs) > 0 {
		expires := certs[0].NotAfter
		status.ExpiresAt = &expires
		status.Issuer = issuerName(certs[0])
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodHead, "https://"+string(hostname)+"/", nil)

	if err != nil {
		return
	}

	req.Header.Set("User-Agent", "checkship")
	req.Close = true

	if err = req.Write(client); err != nil {
		return
	}

	res, err := http.ReadResponse(bufio.NewReader(client), req)

	if err != nil {
		return
	}

	res.Body.Close()

	if isOriginError(res.StatusCode) {
		status.Edge = check_app_domains.EdgeUnreachable
	} else {
		status.Edge = check_app_domains.EdgeOk
	}
}

// The statuses only Cloudflare gives, when it can't reach what is behind it: 520 to 526, and 530
// (such as 1033, a tunnel without a connector).
// https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/
func isOriginError(status int) bool {
	return status >= 520 && status <= 526 || status == 530
}

// Its IPv4 address when it has one, since a container often has no IPv6.
func preferred(ips []net.IP) net.IP {
	for _, ip := range ips {
		if ip.To4() != nil {
			return ip
		}
	}

	return ips[0]
}
