# Custom domains

Serve an application at your own domain, such as `app.acme.com`, next to the address checkship gives it. This page walks through it from start to finish. The rules and every status are in the reference: [Applications › Custom domains](/reference/applications#custom-domains). If your domain's DNS is at Cloudflare, [Cloudflare](/guide/cloudflare) can do the DNS part for you.

## How it works {#how-it-works}

Every environment already has a **default address** on its target: `<app>.<target domain>` (and `<service>.<app>.<target domain>` for other services), such as `notes-web.apps.acme.com`. Your **custom domains** are added next to it:

```
visitor ──▶ app.acme.com ──DNS──▶ your target's proxy (Traefik) ──▶ the service's container
visitor ──▶ notes-web.apps.acme.com ──────────────────────────────▶ the same container
```

- **Per environment, per service.** Production and staging have their own domains. In each, a domain belongs to one service of your compose file and reaches its first web port, the one that gets the default address.
- **The default address keeps working.** It's a fallback while DNS or the certificate isn't ready, and stays useful for testing.
- **Primary domain.** The first domain of the main service becomes the environment's primary address: the **Visit** button, the overview and the services list show it first, with the default address "also at".
- **One router per domain.** At deploy time checkship gives each domain its own route on the target's proxy, so each gets its own certificate, and a domain whose DNS isn't ready can't break the others.

## Before you start {#before}

- **A target with an automatic proxy**, meaning a target with a URL (`http://…` or `https://…`). A target with a [manual proxy](/reference/targets#proxy) can't serve custom domains: you run your own proxy there.
- **A domain you control**, at any DNS provider.
- **Where the target is reachable from:**
  - An `https://` target on a server with a public address: visitors come straight to it, and checkship gets a Let's Encrypt certificate for each domain (ports **80** and **443** must be open).
  - An `http://` target behind a home router or on a laptop: the internet can't reach it, so go through a [Cloudflare Tunnel](/guide/cloudflare#ways). Cloudflare handles HTTPS.

## Step by step {#steps}

### 1. Add the domain {#add}

Open the application's **Settings**, and press **Open** next to **Domains** under the environment. The page explains each part as you go.

- Under the service that should answer (the website, or the API), type the name only: `app.acme.com`. No `https://`, port or path.
- Add as many as you need (up to 20 per service). Use **Another service** for a service that hasn't been deployed yet.
- Internationalized names (`bücher.example`) are accepted, stored in their ASCII form (`xn--bcher-kva.example`) and shown in both.

The page refuses, with the reason, a name another application already uses (and names it), a name the other environment of this application has, a name inside the target's own domain (checkship already serves those), checkship's own address, wildcards, IP addresses and anything that isn't a hostname. A domain you saved before keeps working when the address of the target or of checkship changes, and never blocks other changes: only new names are checked against those.

### 2. Point DNS at the target {#dns}

**Create these at your DNS provider** lists the exact record for each domain:

| Your domain | Record | Value |
| --- | --- | --- |
| A subdomain, `app.acme.com` | `CNAME` | the service's default address, `notes-web.apps.acme.com` |
| The bare domain, `acme.com` | `A` (and `AAAA`) | the target's addresses, `203.0.113.10` |

A bare domain can't have a CNAME in standard DNS, which is why it gets the addresses instead. (Cloudflare accepts a CNAME at the root and flattens it.)

Create the record at your DNS provider and keep the page open: it checks a domain as soon as you add it, before anything is saved, and again every 15 seconds until it works. Wait until the domain shows **Points here** (or **Behind Cloudflare**).

::: tip Point DNS before saving
On an `https` target, Let's Encrypt allows only **5 failed validations per domain per hour**. A domain saved before its DNS points at the target fails its certificate, and the proxy [doesn't ask again by itself](#retry) once DNS is fixed. The page asks before it saves such a domain.
:::

### 3. Save and redeploy {#save}

Press **Save and redeploy**. checkship saves the domains and redeploys the environment with a route per domain. The deployment log says what it did:

```
[INFO] serving web on app.acme.com
```

Domains it can't serve are listed as warnings in the log, such as a service that isn't in the compose file or has no web port.

### 4. Check it {#check}

- Open the domain in a browser. On an `https` target, the proxy asks for the certificate when the redeploy ends, and usually has it within a minute.
- The Domains page should now show **Works, with HTTPS**, with who issued the certificate and until when (**Points here** on an `http` target).
- The overview shows the domain as the environment's address, with the default one under it.

## Without Cloudflare {#without-cloudflare}

Nothing here needs Cloudflare. Any DNS provider works, and Let's Encrypt gives the certificates to your own server.

### What it takes

1. **A server with a public address**, and an `https://` target on it. A server installed without a domain has an `http://…sslip.io` address, which gives no certificates: point `*.apps.acme.com` at the server with an `A` record, then set the target to `https://apps.acme.com` in **Targets › This machine › Settings**. Applications [stop answering at the old address](/reference/targets#url).
2. **Ports 80 and 443 open to everyone**, in the firewall of your provider (the *security group* on AWS). Port 80 is needed even if every visitor uses HTTPS: Let's Encrypt [checks the domain there](https://letsencrypt.org/docs/challenge-types/) and nowhere else, at every renewal too.
3. **The records**, at the company where the domain's nameservers are:

   ```
   app.acme.com.   300  IN  CNAME  notes-web.apps.acme.com.
   acme.com.       300  IN  A      203.0.113.10
   acme.com.       300  IN  AAAA   2001:db8::10
   ```

   Only add an `AAAA` record if the server answers on that IPv6 address. Let's Encrypt prefers IPv6, so a wrong one can stop the certificate while the site looks fine to you. Delete old `A` and `AAAA` records of the same name, such as the parking page of your registrar.

A low TTL such as 300 seconds makes a later change quick. Lower it before you move a domain, not after: the old answer lives as long as the old TTL.

### At home, or behind a router

Forward ports 80 and 443 of the router to the machine, and point the domain at the router's public address. Two things can prevent it:

- **Your provider shares one address between customers** (CGNAT): the address the router shows isn't the one websites see. Ask for a public IPv4 address, or use a [tunnel](/guide/cloudflare#ways).
- **The address changes**: use the dynamic DNS of your router or registrar, and point your domain at that name with a `CNAME`.

### Leaving Cloudflare

1. If a tunnel serves the domain, give the target an `https://` address first, and open its ports. If checkship made the tunnel, press **Disconnect** on the target's page: it deletes the tunnel and the records it created, so create the new ones right after. A tunnel works without open ports; a direct domain doesn't.
2. Turn the record to **DNS only** (grey cloud), pointing at the server. The Domains page then sees the server itself, and shows what is missing.
3. To leave its DNS as well, copy every record to the new provider **before** you change the nameservers at your registrar. If DNSSEC is on, turn it off first and wait for the old `DS` record to expire, or the domain stops resolving.

### Hardening {#hardening}

- **CAA** says who may issue certificates for your domain. This allows Let's Encrypt only, in the way checkship uses it:

  ```
  acme.com.  IN  CAA  0 issue "letsencrypt.org; validationmethods=http-01"
  ```

  It covers the subdomains too. With `validationmethods=dns-01` alone, checkship can't get a certificate, and the page says so. `accounturi` limits it to one account: each target has its own.
- **DNSSEC** signs your records, so nobody can forge them on the way. Turn it on at your DNS provider, then add the `DS` record it gives at your registrar. A mistake there takes the whole domain down.
- **HSTS** tells browsers to never use plain HTTP again. It is up to each application, because it can't be taken back before it expires: send `Strict-Transport-Security: max-age=2592000` from the application once HTTPS works, and raise it later.
- **Two-factor authentication** on your registrar and DNS accounts. Whoever controls the DNS can get a valid certificate.
- **Delete the records** of what you no longer serve: see [Removing a domain](#remove).

## What the statuses mean {#statuses}

| Status | What it means | What to do |
| --- | --- | --- |
| Points here | DNS sends visitors to this target | Nothing |
| Behind Cloudflare | Every address is Cloudflare's: the record is proxied | Nothing |
| Unreachable through Cloudflare | Cloudflare answers visitors with an error (520 to 526, or 530) | See [Cloudflare › Troubleshooting](/guide/cloudflare#troubleshooting) |
| Points to another server | DNS sends visitors to other addresses (shown) | Fix the record with the value under **Create these at your DNS provider** |
| Points partly elsewhere | Some of its addresses are another server's, often an old `AAAA` | Delete the records it names |
| No DNS record | The name doesn't exist yet | Create the record |
| CAA blocks the certificate | CAA records only allow other certificate authorities, or another way to prove the domain | Add `CAA 0 issue "letsencrypt.org"` |
| CAA allows one account | A CAA record names one account at Let's Encrypt (`accounturi`) | Remove `accounturi` if it isn't the one of this target |
| No answer on port 80 | Let's Encrypt can't check the domain | Open port 80 in the server's firewall |
| Certificate not ready | HTTPS isn't issued yet | Wait a minute; then see [below](#retry) |
| Certificate not renewed | It ends in less than 14 days, and should have been renewed 30 days before | Check port 80 and DNS, then [ask again](#retry) |
| Works, with HTTPS | A valid certificate, with its issuer and expiry | Nothing: it renews on its own |
| No answer on port 443 | Nothing answered on port 443 of the target | Open port 443 in the server's firewall |

The check asks the **domain's own nameservers**, so a change shows at once. When other resolvers may still have the old answer, the page says for how long.

What it contacts is limited: DNS servers on public addresses, ports 80 and 443 of **the target's own address**, and, for a domain behind Cloudflare, one request to an address of Cloudflare's published ranges. Nothing in a domain's records can send it elsewhere.

::: warning It looks from the inside
checkship connects from its own server. On the machine that runs the target, a firewall that only stops the outside doesn't show. Open the domain once from another network, such as a phone on mobile data.
:::

### When the certificate doesn't come {#retry}

The proxy asks for a certificate when its routes change, not when someone visits. If DNS, CAA or a port was wrong at that moment, fix it, wait until the page shows it, then restart the proxy on the target:

```sh
docker restart $(docker ps -q --filter "name=checkship-internal-.*-proxy-1")
```

Existing certificates are kept, and other domains are away for a few seconds. If it still fails, the reason from Let's Encrypt is in `docker logs` of the same container. After 5 failures for a domain, wait: one more try is allowed every 12 minutes.

## Example: a web app and its API on their own domains {#example}

A common setup: a web app at `app.acme.com` that calls its API at `api.acme.com`. These are two checkship applications on the same target. The checkship repository's tests used the same pair on `gitdesk.app` behind a Cloudflare Tunnel.

**The API** (`notes-api`), a compose file whose service `api` listens on port 8000:

```yaml
services:
  api:
    build: .
    restart: unless-stopped
    ports:
      - "8000:8000"
```

**The web app** (`notes-web`), whose service `web` is nginx serving a page:

```yaml
services:
  web:
    build: .
    restart: unless-stopped
    ports:
      - "8080:80"
```

1. Create both applications on the target. Add `api.acme.com` under `api` in `notes-api`'s production domains, and `app.acme.com` under `web` in `notes-web`'s.
2. Point both names at the target (two CNAMEs, or let [Connect Cloudflare](/guide/cloudflare) create them), then deploy both.
3. In the web app, call the API by its domain, not its default address, so it keeps working wherever the API moves:

   ```js
   const API = 'https://api.acme.com';
   const notes = await fetch(`${API}/api/notes`).then((res) => res.json());
   ```

4. The API must allow the web app's origin, since they are two domains (CORS):

   ```
   Access-Control-Allow-Origin: https://app.acme.com
   Access-Control-Allow-Methods: GET, POST, OPTIONS
   Access-Control-Allow-Headers: Content-Type
   ```

Both default addresses keep answering too: `notes-api.apps.acme.com` and `notes-web.apps.acme.com`.

## With the API {#api}

Everything on the page is in the [API](/reference/api#custom-domains). Domains are part of an environment, next to its variables:

```sh
curl -X PATCH -H "Authorization: Bearer <API key>" -H "Content-Type: application/json" \
  -d '{"production": {"target": "<target id>", "domains": {"web": ["app.acme.com"]}}}' \
  https://checkship.example.com/api/v1/apps/<app id>
```

Changing domains redeploys the environment. `GET /api/v1/apps/<app id>/domains/check?environment=production` returns each domain's status; add `&hostname=app.acme.com` to check a name before you save it.

## Removing a domain {#remove}

Remove it on the Domains page and save: the environment is redeployed without it, and the name is free for another application. Then **delete its DNS record** at your provider. A record left pointing at a server that no longer serves the name (dangling DNS) could later be claimed by whatever answers there. The same goes for every domain of an application you delete. With [Connect Cloudflare](/guide/cloudflare), checkship deletes the records it created for you.

## Troubleshooting {#troubleshooting}

| What you see | Why | Fix |
| --- | --- | --- |
| `domain_already_used` | Another application has the domain | Remove it there first; the error names the application |
| `domain_reserved_by_target` | The name is inside the target's domain | Use the default address, or another name |
| `custom_domains_need_automatic_proxy` | The target has a manual proxy | Give the target a URL, or route the domain in your own proxy |
| The browser shows a certificate warning | The certificate isn't issued yet | See [When the certificate doesn't come](#retry) |
| 404 from the proxy | The redeploy is still running, or the service has no web port | Wait for the deployment, then read its log |
| It works from one device but not another | That device's DNS cache still has the old answer | Wait for the TTL, or flush the cache (`resolvectl flush-caches` on Linux) |
| Cloudflare error 1033 or 530 | The tunnel's connector isn't running | See [Cloudflare › Troubleshooting](/guide/cloudflare#troubleshooting) |

Not supported yet: wildcard domains (`*.acme.com`, they need a DNS-01 challenge with your DNS provider), path prefixes, and redirects between domains (such as `www` to the bare domain).
