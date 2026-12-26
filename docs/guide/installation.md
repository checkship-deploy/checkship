# Installation

## On a server, with one command (recommended) {#one-command}

On a Linux server (x86_64 or arm64), run:

```sh
curl -fsSL https://raw.githubusercontent.com/checkship-deploy/checkship/main/install.sh | sudo sh
```

It installs Docker and its Compose plugin if they are missing, asks for the email and password of the first account, starts **checkship**, waits until it answers, then prepares the server for your applications and [their backups](#backups): once it is done, [This machine](/reference/targets) is ready to deploy to. Each step is shown as it runs, and the end gives the address of the dashboard, such as `http://203.0.113.7:8080`, the one of your applications, and the ports to open.

It also makes sure that Docker starts with the server, and warns when Docker is too old or the disk almost full. A new server often updates itself in the background, which blocks other installations: the installer waits for it.

::: warning
Whoever signs in to the dashboard controls Docker on the server, and port `8080` is not encrypted. In the firewall of your provider (the *security group* on AWS), open it to your own IP address only, or use a domain.
:::

::: warning `ufw` doesn't protect published ports
Docker writes its own firewall rules, which come [before those of `ufw`](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw): a port published by a container is open even if `ufw` denies it. Use the firewall of your provider, which stands in front of the server.
:::

### The address of your applications {#automatic-address}

Every application gets a name in front of a root address, which an IP address alone can't have. Without a domain, the installer makes one from the address of the server: `http://203.0.113.7.sslip.io`, so applications open on `http://<app>.203.0.113.7.sslip.io`. Open port `80` to those who visit them.

[sslip.io](https://sslip.io) is a free public DNS service that answers any name containing an IP address with that address. It is good to start with, and has limits:

- It is **not encrypted**. All the users of sslip.io share one quota of Let's Encrypt certificates, so https can't be counted on there. Recent versions of Chrome ask before they open an address without https: **Continue to site** opens it.
- It **depends on a service** that neither you nor checkship runs. When it doesn't answer, new visitors don't find your applications. They keep running, and visits don't go through it.
- On a **private address**, such as `192.168.1.20`, applications only open on the same network. Some routers refuse such names (*DNS rebinding protection*).

For https and your own names, use a domain, below, or change the address at any time in **Targets › This machine › Settings**. On a computer where only you open the applications, `--address http://docker.localhost` needs no outside service, but those addresses open on that very computer only.

An address you set is never replaced when you run the installer again. A server that had no address before keeps none, because you may route the traffic yourself: set one in the dashboard, or run the command with `--address`.

### The storage of your backups {#backups}

The last step waits for the [built-in backup storage](/reference/backups#builtin), an S3 server that **checkship** runs next to your applications. It says **Ready** once a file was written there and read back, so the first backup works right away.

If it says that the storage doesn't work yet, the reason is on the same line. **checkship** is installed all the same and keeps trying. Backups stay in its data folder until then, and are sent afterwards. If you chose another storage, or this server only, the installer checks that one and changes nothing.

This storage is on the same server as your applications: to survive the loss of the server, [choose another place](/reference/backups#storage).

### If the port of the dashboard is taken {#dashboard-port}

The installer stops before it starts **checkship** and says which program uses port `8080`. Run it again with another one, such as `--port 8081`.

### If port 80 is taken {#port-80}

**checkship** is installed and its dashboard works, but applications can't be reached yet. The installer and the page of the target say which program uses the port. Then either:

- stop that program and run the command again, or click **Set up again** on **Targets › This machine**;
- or keep it, for example your own nginx, and send the traffic yourself: change the address of the target to **I do it myself**.

### With a domain and https

Point `example.com` and `*.example.com` to the server, open the ports `80` and `443` to everyone, then run:

```sh
curl -fsSL https://raw.githubusercontent.com/checkship-deploy/checkship/main/install.sh | sudo sh -s -- --domain example.com
```

The dashboard is on `https://checkship.example.com` and applications on `https://<app>.example.com`, with certificates from Let's Encrypt. Port `8080` only answers on the server itself.

If **checkship** is already installed without a domain, run the same command: the applications move from the automatic address to the domain, and stop answering at the old one. A version that is too old for this says so: run the command without `--domain` first. If you set another address in the dashboard, change it there first, in **Targets › This machine › Settings**.

### Options

Options go after `sudo sh -s --`.

| Option | Description | Default |
| --- | --- | --- |
| `--domain` | Domain of the dashboard and the applications, see above | |
| `--address` | Root address of the applications without `--domain`, such as `http://apps.example.com` | made from the IP address, [see above](#automatic-address) |
| `--version` | Version to run, such as `2.20.0` | `latest` |
| `--port` | Port of the dashboard | `8080` |
| `--email` | Email of the first account | asked |

To install without any question, for example from a cloud-init script, pass `--email` and set `CHECKSHIP_ADMIN_PASSWORD`. Without it, a password is generated and printed.

### What it puts on the server

Everything is in `/opt/checkship`: `compose.yml`, which each run replaces, and `.env`, readable by root only. Put your own changes to the service, such as other [settings](/guide/configuration), in a `compose.override.yml` next to them: it is never touched. The data is in the `checkship_data` volume.

Run the same command again to [update](/guide/updating#one-command). The domain, the address and the port are remembered.

If you choose a Docker-based installation, you **must** have [Docker >= v19.03](https://docs.docker.com/get-docker/) installed (2019-07-22).

**Compose** and **Git** are packaged inside checkship itself so you don't have to bother with them.

## With Compose {#with-compose}

Simply save the following `compose.yml` file in a folder, [configure it according to your needs](/guide/configuration) and run `docker compose up -d`:

```yml
services:
  web:
    restart: unless-stopped
    image: ghcr.io/checkship-deploy/checkship:latest # <- You probably better sets the version explicitly here
    environment:
      - ADMIN_EMAIL=admin@example.com # <- Change this
      - ADMIN_PASSWORD=admin # <- Change this
      # (...) sets other environment variables here, see the configuration documentation
    ports:
      - "8080:8080"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ssh:/root/.ssh # If you deploy on remote servers, keep ssh related configurations
      - data:/checkship/data # The /checkship/data directory contains the database, configuration file and everything deployed by checkship, so keep it :)

volumes:
  ssh:
  data:
```

With the Docker socket mounted as above, **checkship** creates a local target if needed and pulls and starts its built-in VersityGW backup storage on first start. You do not need `EXPOSED_ON` to enable backup storage; that setting is only for exposing **checkship** through its proxy. The target gets no address, so its proxy isn't started, unless you set `LOCAL_TARGET_URL` to one, such as `http://docker.localhost` or `http://203.0.113.7.sslip.io`, before the first start. If the Docker engine cannot be reached, checkship still starts and keeps backup archives in its data folder.

## With Docker

Don't forget to sets the [appropriate environment variables](/guide/configuration) according to your needs.

```sh
docker run -d \
  -e "ADMIN_EMAIL=admin@example.com" \
  -e "ADMIN_PASSWORD=admin" \
  -v "/var/run/docker.sock:/var/run/docker.sock" \
  -v "checkshipdata:/checkship/data" \
  -v "checkshipssh:/root/.ssh" \
  -p "8080:8080" \
  ghcr.io/checkship-deploy/checkship
```

::: info
On windows, you may have to run the command on one line without the backslashes.
:::

## From sources

You'll need **Go** installed on your machine (at least 1.21) and **Node** for the frontend stuff (at least 1.18).

::: info
On **Windows**, you will need a gcc compiler such as [tdm gcc](https://jmeubank.github.io/tdm-gcc/) to build the sqlite3 driver correctly.
:::

Retrieve the checkship sources by either [cloning the repository](https://github.com/checkship-deploy/checkship) or downloading them on the [Releases page](https://github.com/checkship-deploy/checkship/releases) and run:

```sh
make build && ./checkship serve
```

## Exposing checkship itself {#exposing-checkship}

You probably want to expose checkship itself on an url without a port and with a valid certificate. You can manage this part yourself or just leverage the proxy deployed by checkship.

::: warning
If you choose to expose **checkship** with the local target, you **should never** delete the target or things may break.

If it happens, you can map the port `8080` to access your checkship instance (on the root domain and port) and reconfigure the target. Once done, you can remove the ports section since checkship will be exposed by the proxy.
:::

To do this, we recommend to use the [docker compose installation](#with-compose) and add the missing parts.

```yml
services:
  web:
    restart: unless-stopped
    image: ghcr.io/checkship-deploy/checkship:latest # <- You probably better sets the version explicitly here
    container_name: checkship # Should match the user portion of EXPOSED_ON when exposing checkship using a local target // [!code ++]
    environment:
      - ADMIN_EMAIL=admin@example.com # <- Change this
      - ADMIN_PASSWORD=admin # <- Change this
      # (...) sets other environment variables here, see the configuration documentation
      - EXPOSED_ON=http://checkship@docker.localhost # <- Change this to where you want checkship to be exposed, the user part represents the container name, see above. // [!code ++]
      - HTTP_SECURE= # Force fallback to the default handling of http secure (based on EXPOSED_ON if set) // [!code ++]
    ports: // [!code --]
      - "8080:8080" // [!code --]
    labels: // [!code ++]
      - app.checkship.exposed=true // [!code ++]
      - app.checkship.subdomain=mycheckship # Subdomain where checkship will be exposed on the default target represented by EXPOSED_ON, here http://mycheckship.docker.localhost // [!code ++]
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ssh:/root/.ssh # If you deploy on remote servers, keep ssh related configurations
      - data:/checkship/data # The /checkship/data directory contains the database, configuration file and everything deployed by checkship, so keep it :)

volumes:
  ssh:
  data:
```

::: info
If set, the `EXPOSED_ON` will be used to determine:

- The name of the checkship container itself which must be attached to the local target,
- The default local target URL if no one exists yet.

If a local target already exists, the container will be attached to it without updating the target URL. The local target may already have been created for built-in backup storage; set `EXPOSED_ON` before first startup if you want it to receive the default URL automatically.

If the container can't be exposed, for example because the target has no URL, **checkship** starts anyway and says why in its logs.
:::

## Behind a reverse proxy {#reverse-proxy}

If you put checkship behind your own reverse proxy (nginx, Caddy, Traefik…), it must let **server-sent events** through as they are written. The dashboard uses them for live updates, the [live deployment logs](/reference/deployments#live-logs) and the runtime logs of an application. A proxy that buffers or compresses these responses makes logs arrive in bursts, or only when the deployment ends.

checkship already answers these streams with `Content-Type: text/event-stream`, `Cache-Control: no-store` and `X-Accel-Buffering: no`. Depending on your proxy, also:

::: code-group

```nginx [nginx]
location /api/v1/ {
    proxy_pass http://checkship:8080;
    proxy_http_version 1.1;
    proxy_buffering off;       # stream responses as they come
    proxy_cache off;
    proxy_read_timeout 1h;     # streams stay open while a deployment runs
    gzip off;
}
```

```caddy [Caddy]
checkship.example.com {
    # Compress only these types: text/event-stream stays out, compression breaks streaming
    encode {
        gzip
        match {
            header Content-Type text/html*
            header Content-Type text/css*
            header Content-Type application/javascript*
            header Content-Type application/json*
        }
    }
    reverse_proxy checkship:8080
}
```

```yml [Traefik (labels)]
labels:
  # Only if you add a compress middleware: leave event streams out of it
  - traefik.http.middlewares.checkship-compress.compress.excludedcontenttypes=text/event-stream
```

:::

The proxy deployed by checkship on its targets needs nothing: it doesn't compress or buffer.
