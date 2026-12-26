package check_app_domains_test

import (
	"context"
	"net"
	"strconv"
	"testing"

	authfixture "github.com/checkship-deploy/checkship/internal/auth/fixture"
	"github.com/checkship-deploy/checkship/internal/deployment/app/check_app_domains"
	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/internal/deployment/fixture"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/must"
	"github.com/checkship-deploy/checkship/pkg/validate"
)

type fakeChecker struct{}

func (fakeChecker) Resolve(context.Context, string) []net.IP {
	return []net.IP{net.ParseIP("203.0.113.10")}
}

func (fakeChecker) Check(_ context.Context, hostname domain.Hostname, _ string, _ []net.IP, _ bool) check_app_domains.DomainStatus {
	return check_app_domains.DomainStatus{Hostname: string(hostname), Dns: check_app_domains.DnsPointsHere}
}

func Test_CheckAppDomains(t *testing.T) {
	user := authfixture.User()
	target := fixture.Target(fixture.WithTargetCreatedBy(user.ID()))
	assert.Nil(t, target.ExposeServicesAutomatically(domain.NewTargetUrlRequirement(must.Panic(domain.UrlFrom("https://apps.example.net")), true)))
	production := domain.NewEnvironmentConfig(target.ID())
	production.HasDomains(domain.ServicesDomains{"web": {"shop.example.com", "example.com"}, "api": {"api.example.com"}})
	app := fixture.App(
		fixture.WithAppCreatedBy(user.ID()),
		fixture.WithEnvironmentConfig(production, domain.NewEnvironmentConfig(target.ID())),
	)
	db := fixture.PrepareDatabase(t, fixture.WithUsers(&user), fixture.WithTargets(&target), fixture.WithApps(&app))
	handler := check_app_domains.Handler(db.AppsStore, db.TargetsStore, fakeChecker{})

	check := func(hostnames ...string) (names []string, services []string, err error) {
		result, err := handler(context.Background(), check_app_domains.Query{
			AppID: string(app.ID()), Environment: "production", Hostnames: hostnames,
		})

		for _, status := range result.Domains {
			names = append(names, status.Hostname)
			services = append(services, status.Service)
		}

		return names, services, err
	}

	t.Run("should check the saved domains", func(t *testing.T) {
		names, services, err := check()

		assert.Nil(t, err)
		assert.DeepEqual(t, []string{"api.example.com", "example.com", "shop.example.com"}, names)
		assert.DeepEqual(t, []string{"api", "web", "web"}, services)
	})

	t.Run("should check the given names instead, saved or not, once each", func(t *testing.T) {
		names, services, err := check("New.example.org", "shop.example.com", "new.example.org.")

		assert.Nil(t, err)
		assert.DeepEqual(t, []string{"new.example.org", "shop.example.com"}, names)
		assert.DeepEqual(t, []string{"", "web"}, services)
	})

	t.Run("should refuse what isn't a hostname", func(t *testing.T) {
		_, _, err := check("example.org", "169.254.169.254", "http://example.org/")

		assert.ValidationError(t, validate.FieldErrors{
			"hostname.1": domain.ErrInvalidHostname,
			"hostname.2": domain.ErrInvalidHostname,
		}, err)
	})

	t.Run("should refuse too many names", func(t *testing.T) {
		names := make([]string, domain.MaxDomainsPerEnvironment+1)
		for i := range names {
			names[i] = "shop" + strconv.Itoa(i) + ".example.org"
		}

		_, _, err := check(names...)

		assert.ValidationError(t, validate.FieldErrors{"hostname": domain.ErrTooManyDomains}, err)
	})
}
