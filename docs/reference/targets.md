# Targets

Targets represents an **host** where your deployments will be exposed. When configuring an application, you choose on which target a specific environment should be deployed.

::: info
For now, only one target per host is allowed.
:::

On first start, **checkship** creates a **This machine** target when one does not exist, for your deployments and for the built-in backup storage.

- Installed with [the installer](/guide/installation#one-command), it is ready to deploy to, with an address made from your domain or [from the IP address of the server](/guide/installation#automatic-address).
- Started another way, it gets the root URL in `LOCAL_TARGET_URL` or `EXPOSED_ON`, and none without them: open its **Settings** to set one.

**checkship** never changes the URL of a target that exists, on an update or a restart.

When that URL can't work from where you opened the dashboard, for example `http://docker.localhost` on a server you open at `https://panel.example.com`, the dashboard says so before you create an application, with the address that fits, here `http://example.com`. It is filled in for you in the target's **Settings**: check that `*.example.com` leads to the server, then save. It is `http` because something else, such as a [Cloudflare tunnel](/guide/cloudflare), already brings `https` there. An address you chose yourself is never questioned.

## Proxy configuration {#proxy}

When declaring a target, you must choose how the proxy (needed to make your services available from the outside world) should be managed:

- **Automatic** (*checkship does it*): **checkship** will deploy and configure a [traefik](https://traefik.io/traefik/) proxy on the target. Services urls will be automatically generated based on the [target's url](#url) and [service file](/reference/providers/docker#exposing-services) when deploying. Exposed services will also join the proxy network.
- **Manual** (*I do it myself*): you're in charge of **everything** related to services exposure. **checkship** will deploy services on this target without attempting to expose them in any way.

### Url

If the target manages the proxy itself, this url **determines where your applications will be made available**. It should be a **root url** as applications will use subdomains on it.

It may carry a port, such as `http://docker.localhost:8090`, when something in front of the target forwards that port to the proxy, which still listens on 80 (and 443). Application links keep the port; the proxy routes on the hostname alone, and DNS records point to it.

The scheme associated with this url (`http` or `https`) will determine if certificates should be generated or not. With `https`, the proxy gets them from Let's Encrypt with the **HTTP-01** challenge (port 80 must be reachable from the internet), which also works for [custom domains](/reference/applications#custom-domains) proxied by Cloudflare. Targets set up by a version that used the TLS-ALPN-01 challenge are reconfigured once, on their own, at startup.

It needs a name, since applications get theirs in front of it: `http://203.0.113.7` can't work. Without a domain, the dashboard suggests `http://203.0.113.7.sslip.io`, a name that leads to the IP address it contains. [See what that implies](/guide/installation#automatic-address).

Applications already deployed follow a new url at once, and stop answering at the old one, but variables that hold the old url have to be changed by hand. After going from a manual to an automatic proxy, or the other way around, deploy them again.

The proxy is pinned to one exact Traefik version, and each checkship release brings the current one: at startup, checkship updates the proxy of every automatic target that is behind, once. Certificates are kept, and applications are away for a few seconds. The proxy runs with a read-only file system and without the privileges it doesn't need. Traefik v3 needs Docker 19.03 or later on the target; router rules in your own labels keep the syntax of v2.

Only targets with an automatic proxy can serve [custom domains](/reference/applications#custom-domains).

### Cloudflare {#cloudflare}

A target with an automatic proxy can be connected to a Cloudflare account with an API token ([Guide › Cloudflare](/guide/cloudflare#connect)). checkship then keeps the DNS records of the target's custom domains in step on Cloudflare, and for an `http://` target the internet can't reach, runs a Cloudflare Tunnel connector (`checkship-tunnel-<target>`) next to the proxy. The target's page shows the connection under **Cloudflare**, with **Disconnect**. Deleting the target disconnects it.

## Providers {#providers}

You must choose one provider kind when creating a target. Some providers have specific parameters for you to configure how things work. See the [providers reference](/reference/providers) for more informations.

::: warning
Whatever provider you choose, you should make sure your **DNS is correctly configured with a wildcard redirecting to the target host**, the [DigitalOcean procedure](https://docs.digitalocean.com/glossary/wildcard-record/) can be applied to your specific provider.
:::

## Remote targets

When configuring a remote target, you'll **have to add** the public key associated with the private one you'll be using to connect to the host to the `~/.ssh/authorized_keys` file. You can check the [Digital Ocean documentation](https://docs.digitalocean.com/products/droplets/how-to/add-ssh-keys/to-existing-droplet/#with-ssh) for more information.

## Configuration {#configuration}

When creating a target, updating its url / provider configuration or when new custom entrypoints should be created to handle custom ports, a **configuration process** will occur to make sure the target is ready to handle deployments. This [task](/reference/jobs) will deploy the needed infrastructure on the target.

::: info
If you messed your server up, you can **reconfigure** a target by clicking the corresponding button on the interface. It will relaunch the configuration process.
:::

### When it fails {#failed}

The page of the target shows what Docker or SSH said, and what to check:

- **A port is already used**: the proxy needs port 80, and 443 with `https`. The page names the port, and the container that holds it if there is one. Stop that program and click **Set up again**, or change the address to **I do it myself** and route the traffic with the program you have.
- **An image can't be downloaded**: the server has to reach Docker Hub.
- **The server can't be reached**: it has to answer on its SSH port, accept the key, and let the user run Docker.

Deployments to the target fail until its configuration succeeds. Applications that already run there are left alone.

## Cleanup

Deleting a target will remove **everything created by checkship** on it:

- Containers
- Images
- Networks
- Volumes

A remote target that was never configured correctly is only forgotten: what a failed setup left on the server stays there.

A target that runs the [built-in backup storage](/reference/backups#builtin) cannot be deleted: move the storage to another target on **Backups › Storage** first, and wait until its backups have [moved](/reference/backups#moving).

::: info
If you want to delete a target and the cleanup could not be done correctly because of a particular situation, you can [cancel the cleanup job](/reference/jobs#cancellation) from the **jobs** page.
:::
