<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/public/logo-dark.svg">
    <img src="docs/public/logo-light.svg" alt="checkship" height="56">
  </picture>
</p>

<p align="center">Painless self-hosted deployment platform.</p>

## Goal

Got an already working docker compose file for your project? Send it to your **checkship** instance and it goes live on your own infrastructure, with every service deployed and exposed on nice URLs, with certificates when you use `https`.

Docker is the only backend supported at the moment.

## Getting started

On a Linux server, one command installs Docker if it is missing, then **checkship**. Run it again to update:

```sh
curl -fsSL https://raw.githubusercontent.com/checkship-deploy/checkship/main/install.sh | sudo sh
```

The server is then ready to deploy to: applications open on `http://<app>.<ip>.sslip.io`, a name made from its IP address. With a domain, the dashboard and your applications get https: see the [installation guide](docs/guide/installation.md#one-command).

To try it on your own computer, with Docker already there:

```sh
docker run -d \
  -e "ADMIN_EMAIL=admin@example.com" \
  -e "ADMIN_PASSWORD=admin" \
  -e "LOCAL_TARGET_URL=http://docker.localhost" \
  -v "/var/run/docker.sock:/var/run/docker.sock" \
  -v "checkshipdata:/checkship/data" \
  -v "checkshipssh:/root/.ssh" \
  -p "8080:8080" \
  ghcr.io/checkship-deploy/checkship
```

Then open http://localhost:8080 and sign in with the credentials above. The [quickstart](docs/guide/quickstart.md) walks you through your first application and deployment.

## Documentation

- [Quickstart](docs/guide/quickstart.md)
- [Installation](docs/guide/installation.md) and [configuration](docs/guide/configuration.md)
- [Targets](docs/reference/targets.md), [applications](docs/reference/applications.md), [deployments](docs/reference/deployments.md), [Docker provider](docs/reference/providers/docker.md)
- [Continuous integration](docs/guide/continuous-integration-deployment.md) and [API](docs/reference/api.md)
- [AGENT.md](AGENT.md): architecture and system design for contributors and coding agents

## Development

```sh
make serve-back    # API on :8080 with an admin@example.com / admin account
make serve-web     # dashboard dev server, gets its data from the API
make test          # frontend and backend tests
make build         # builds the dashboard, then the ./checkship binary
npm run build:icons  # regenerates assets/brand/icon.png and icon.ico from the brand mark
```

## License

checkship is free software released under the [GNU General Public License v3.0](LICENSE).
