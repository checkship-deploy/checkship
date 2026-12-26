package check_app_domains

import (
	"context"
	"net"
	"slices"
	"strconv"
	"sync"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/bus"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

// DNS statuses
const (
	DnsPointsHere       = "points_here"       // Resolves to the target (or a CNAME leads to its default address)
	DnsBehindCloudflare = "behind_cloudflare" // Only Cloudflare addresses: proxied, the check can't see past it
	DnsPointsPartly     = "points_partly"     // Some of its addresses are the target's, others aren't
	DnsPointsElsewhere  = "points_elsewhere"  // Resolves to other addresses
	DnsNoRecord         = "no_record"         // The name doesn't resolve
	DnsUnknown          = "unknown"           // The lookup failed (resolver unreachable, timeout)
)

// CAA statuses
const (
	CaaOk      = "caa_ok"     // No CAA record, or one that allows Let's Encrypt
	CaaBlocks  = "caa_blocks" // CAA records allow other CAs only, or other ways of proving the domain
	CaaUnknown = "caa_unknown"
)

// Certificate statuses (https targets, domains pointing here only)
const (
	CertificateOk          = "certificate_ok"       // A valid certificate for the domain
	CertificateExpiring    = "certificate_expiring" // Valid, but it should have been renewed by now
	CertificateDefault     = "default_certificate"  // The proxy's own certificate: not issued yet
	CertificateUnreachable = "unreachable"          // Nothing answered on port 443
)

// Whether the site answers through Cloudflare (domains behind it only)
const (
	EdgeOk          = "ok"
	EdgeUnreachable = "unreachable" // Cloudflare answers that it can't reach the target
	EdgeUnknown     = "unknown"
)

// Port 80 of the target, as seen from checkship's server
const (
	PortOpen   = "open"
	PortClosed = "closed"
)

// Domains looked up at the same time: each takes a few DNS questions
const concurrentChecks = 8

type (
	// Check the DNS records, CAA records and certificates of an application environment's
	// custom domains (seelf#5).
	Query struct {
		bus.Query[Result]

		AppID       string `json:"-"`
		Environment string `json:"-"`
		// The names to check, as typed, saved or not. The ones saved on the application when empty.
		Hostnames []string `json:"-"`
	}

	Result struct {
		Environment string         `json:"environment"`
		Https       bool           `json:"https"`
		Expected    Expected       `json:"expected"`
		Domains     []DomainStatus `json:"domains"`
	}

	// Where the domains should point: the environment's default address on its target and
	// the addresses it resolves to.
	Expected struct {
		Host      string   `json:"host"`
		Addresses []string `json:"addresses"`
	}

	DomainStatus struct {
		Service       string     `json:"service"`
		Hostname      string     `json:"hostname"`
		Unicode       string     `json:"unicode"`
		Dns           string     `json:"dns"`
		CloudflareDns bool       `json:"cloudflare_dns"` // Its zone's nameservers are Cloudflare's: Connect Cloudflare can set it up
		Addresses     []string   `json:"addresses"`
		Propagating   int        `json:"propagating,omitempty"` // Seconds some resolvers may still give an older answer
		Caa           string     `json:"caa"`
		CaaIssuers    []string   `json:"caa_issuers,omitempty"`
		CaaMethods    []string   `json:"caa_methods,omitempty"` // The only ways Let's Encrypt may prove it: not checkship's (http-01)
		CaaAccount    bool       `json:"caa_account,omitempty"` // Only one Let's Encrypt account may ask, maybe not checkship's
		HttpPort      string     `json:"http_port,omitempty"`
		Edge          string     `json:"edge,omitempty"`
		Certificate   string     `json:"certificate,omitempty"`
		Issuer        string     `json:"issuer,omitempty"`
		ExpiresAt     *time.Time `json:"expires_at,omitempty"`
	}

	// Looks domains up. Anyone signed in may ask for any name, so implementations must never let
	// one choose the host they connect to: the target's own addresses are the allowlist.
	Checker interface {
		// Addresses the given host resolves to (the allowlist for certificate checks).
		Resolve(ctx context.Context, host string) []net.IP
		// Checks one hostname against the expected host and addresses.
		Check(ctx context.Context, hostname domain.Hostname, expectedHost string, expected []net.IP, https bool) DomainStatus
	}
)

func (Query) Name_() string { return "deployment.query.check_app_domains" }

func Handler(
	apps domain.AppsReader,
	targets domain.TargetsReader,
	checker Checker,
) bus.RequestHandler[Result, Query] {
	return func(ctx context.Context, q Query) (Result, error) {
		env, err := domain.EnvironmentFrom(q.Environment)

		if err != nil {
			return Result{}, err
		}

		app, err := apps.GetByID(ctx, domain.AppID(q.AppID))

		if err != nil {
			return Result{}, err
		}

		config := app.Config(env)
		result := Result{Environment: string(env), Domains: []DomainStatus{}}

		target, err := targets.GetByID(ctx, config.Target())

		if err != nil {
			return Result{}, err
		}

		url, isAutomatic := target.Url().TryGet()

		if !isAutomatic {
			return Result{}, domain.ErrCustomDomainsNeedAutomaticProxy
		}

		result.Https = url.UseSSL()
		result.Expected.Host = app.DefaultSubdomain(env) + "." + url.Hostname()
		expected := checker.Resolve(ctx, result.Expected.Host)
		result.Expected.Addresses = addresses(expected)

		saved, _ := config.Domains().TryGet()
		wanted, err := hostnames(q.Hostnames, saved)

		if err != nil {
			return Result{}, err
		}

		result.Domains = make([]DomainStatus, len(wanted))

		var (
			wg   sync.WaitGroup
			slot = make(chan struct{}, concurrentChecks)
		)

		for i, hostname := range wanted {
			wg.Add(1)

			go func() {
				defer wg.Done()

				slot <- struct{}{}
				defer func() { <-slot }()

				status := checker.Check(ctx, hostname, result.Expected.Host, expected, result.Https)
				status.Service = serviceOf(saved, hostname)
				result.Domains[i] = status
			}()
		}

		wg.Wait()

		sortStatuses(result.Domains)

		return result, nil
	}
}

// The names to check: the given ones, or the saved ones.
func hostnames(raw []string, saved domain.ServicesDomains) ([]domain.Hostname, error) {
	if len(raw) == 0 {
		return saved.All(), nil
	}

	if len(raw) > domain.MaxDomainsPerEnvironment {
		return nil, validate.NewError(validate.FieldErrors{"hostname": domain.ErrTooManyDomains})
	}

	var (
		found = make([]domain.Hostname, 0, len(raw))
		errs  = make(validate.FieldErrors)
	)

	for i, value := range raw {
		hostname, err := domain.HostnameFrom(value)

		if err != nil {
			errs["hostname."+strconv.Itoa(i)] = err
		} else if !slices.Contains(found, hostname) {
			found = append(found, hostname)
		}
	}

	if len(errs) > 0 {
		return nil, validate.NewError(errs)
	}

	return found, nil
}

// The service a name is saved on. Empty when it isn't saved.
func serviceOf(saved domain.ServicesDomains, hostname domain.Hostname) string {
	for service, names := range saved {
		if slices.Contains(names, hostname) {
			return service
		}
	}

	return ""
}

func addresses(ips []net.IP) []string {
	out := make([]string, len(ips))

	for i, ip := range ips {
		out[i] = ip.String()
	}

	return out
}
