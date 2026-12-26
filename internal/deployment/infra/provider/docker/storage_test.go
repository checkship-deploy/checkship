package docker

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/must"
	dockertypes "github.com/docker/docker/api/types"
	"github.com/docker/docker/api/types/container"
	"github.com/docker/docker/api/types/network"
	dclient "github.com/docker/docker/client"
)

func testLocalTarget(t *testing.T) domain.Target {
	t.Helper()
	target, err := domain.NewTarget("local", domain.NewProviderConfigRequirement(Data{}, true), "test-user")
	assert.Nil(t, err)
	return target
}

func Test_StoragePublishAddress(t *testing.T) {
	tests := []struct {
		name       string
		daemonHost string
		wantIP     string
		want       string
	}{
		{name: "unix socket", daemonHost: "unix:///var/run/docker.sock", wantIP: "127.0.0.1", want: "127.0.0.1"},
		{name: "local tcp", daemonHost: "tcp://localhost:2375", wantIP: "127.0.0.1", want: "127.0.0.1"},
		{name: "remote tcp", daemonHost: "tcp://docker.example.test:2375", want: "docker.example.test"},
		{name: "remote ipv6 tcp", daemonHost: "tcp://[2001:db8::1]:2375", want: "2001:db8::1"},
		{name: "unparseable", daemonHost: "://bad", wantIP: "127.0.0.1", want: "127.0.0.1"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			ip, address := storagePublishAddress(test.daemonHost)
			assert.Equal(t, test.wantIP, ip)
			assert.Equal(t, test.want, address)
		})
	}
}

func Test_StorageProjectUsesBuiltinImageAndPersistentVolume(t *testing.T) {
	target := testLocalTarget(t)
	project, endpoints := storageProject(target, domain.BuiltinStorageSpec{AccessKey: "key", SecretKey: "secret"}, true)
	service := project.Services[storageService]

	assert.Equal(t, BuiltinStorageImage, service.Image)
	assert.Equal(t, "checkship-internal-storage-"+strings.ToLower(string(target.ID()))+"_data", project.Volumes["data"].Name)
	assert.Equal(t, "/data", service.Volumes[0].Target)
	assert.Equal(t, StorageAlias+":7070", endpoints[0].Address)
	assert.Equal(t, 0, len(service.Ports)) // SetupStorage picks a collision-free host port.
}

func Test_NextFreePort(t *testing.T) {
	port, available := nextFreePort(7070, map[int]bool{7070: true, 7071: true})
	assert.True(t, available)
	assert.Equal(t, 7072, port)

	port, available = nextFreePort(65535, map[int]bool{65535: true})
	assert.False(t, available)
	assert.Equal(t, 65536, port)
}

func Test_PublishStorageAndDetectPortConflicts(t *testing.T) {
	target := testLocalTarget(t)
	project, _ := storageProject(target, domain.BuiltinStorageSpec{}, true)
	publishStorage(project, "127.0.0.1", 7072)
	ports := project.Services[storageService].Ports

	assert.HasLength(t, 1, ports)
	assert.Equal(t, uint32(storagePort), ports[0].Target)
	assert.Equal(t, "7072", ports[0].Published)
	assert.Equal(t, "127.0.0.1", ports[0].HostIP)
	assert.True(t, isPortTaken(errors.New("port is already allocated")))
	assert.True(t, isPortTaken(errors.New("bind: address already in use")))
	assert.False(t, isPortTaken(errors.New("image pull failed")))
}

func Test_LocalDockerSocket(t *testing.T) {
	assert.True(t, localDockerSocket("unix:///var/run/docker.sock"))
	assert.True(t, localDockerSocket("npipe:////./pipe/docker_engine"))
	assert.False(t, localDockerSocket("tcp://docker.example.test:2375"))
	assert.False(t, localDockerSocket("ssh://user@docker.example.test"))
}

func Test_StorageRouteOnTheProxy(t *testing.T) {
	target := testLocalTarget(t)
	assert.Nil(t, target.ExposeServicesAutomatically(
		domain.NewTargetUrlRequirement(must.Panic(domain.TargetUrlFrom("http://203.0.113.7.sslip.io")), true)))

	// Reached without the proxy on this machine: it is not opened to visitors, and doesn't wait for the proxy
	project, endpoints := storageProject(target, domain.BuiltinStorageSpec{}, true)
	assert.HasLength(t, 1, endpoints)
	assert.False(t, bool(project.Networks["default"].External))
	_, isRouted := project.Services[storageService].Labels[SubdomainLabel]
	assert.False(t, isRouted)

	project, endpoints = storageProject(target, domain.BuiltinStorageSpec{}, false)
	assert.HasLength(t, 2, endpoints)
	assert.Equal(t, "s3.203.0.113.7.sslip.io", endpoints[1].Address)
	assert.True(t, bool(project.Networks["default"].External))
}

type fakeApi struct {
	dclient.APIClient
	containers   []dockertypes.Container
	attached     map[string]network.EndpointResource
	disconnected []string
	removed      []string
}

func (f *fakeApi) ContainerList(context.Context, container.ListOptions) ([]dockertypes.Container, error) {
	return f.containers, nil
}

func (f *fakeApi) NetworkInspect(context.Context, string, network.InspectOptions) (network.Inspect, error) {
	return network.Inspect{Containers: f.attached}, nil
}

func (f *fakeApi) NetworkDisconnect(_ context.Context, _ string, id string, _ bool) error {
	f.disconnected = append(f.disconnected, id)
	return nil
}

func (f *fakeApi) NetworkRemove(_ context.Context, id string) error {
	f.removed = append(f.removed, id)
	return nil
}

func Test_ExplainPortTaken(t *testing.T) {
	c := &client{api: &fakeApi{containers: []dockertypes.Container{
		{Names: []string{"/nginx-proxy"}, Ports: []dockertypes.Port{{PublicPort: 80}}},
	}}}

	for message, expected := range map[string]string{
		"Bind for 0.0.0.0:80 failed: port is already allocated":                               "Bind for 0.0.0.0:80 failed: port is already allocated (port 80 is used by the container nginx-proxy)",
		"failed to bind host port for 0.0.0.0:443:172.18.0.2:443/tcp: address already in use": "failed to bind host port for 0.0.0.0:443:172.18.0.2:443/tcp: address already in use",
		"pull access denied": "pull access denied",
	} {
		assert.Equal(t, expected, explainPortTaken(context.Background(), c, errors.New(message)).Error())
	}
}

func Test_RemoveNetworkStillInUse(t *testing.T) {
	api := &fakeApi{attached: map[string]network.EndpointResource{"checkship-id": {}}}

	assert.Nil(t, (&client{api: api}).removeNetwork(context.Background(), "gateway"))
	assert.DeepEqual(t, []string{"checkship-id"}, api.disconnected)
	assert.DeepEqual(t, []string{"gateway"}, api.removed)
}
