# Updating

This procedure depends on the method you choose when [installing checkship](/guide/installation) initially.

::: warning
When switching from a major version to another one (ex. `v1.x.x` to `v2.x.x`), check the [Migration page](/guide/migration) for additional instructions.
:::

::: warning
You should always **make a backup** before updating **checkship** to make sure you don't lose anything if something goes wrong.
:::

::: info
The first update to a version with **Settings › Devices** signs every device out once. Sign in again with the same email and password.
:::

::: info
Versions that move backups to another storage have a new job, `deployment.command.move_backups`. It needs nothing from you, unless every runner in your configuration lists its `jobs`: add it to one of them, or **checkship** doesn't start. See [runners](/guide/configuration#runners).
:::

::: info
Versions with Traefik v3 update the [proxy](/reference/targets#proxy) of each automatic target once, at the first start. Applications don't answer for a few seconds, and certificates are kept. The target needs Docker 19.03 or later. Router rules in your own Traefik labels keep the syntax of v2.
:::

## With the install command {#one-command}

Run it again. It downloads the latest version, or the one given with `--version`, and keeps your data, your domain and your port:

```sh
curl -fsSL https://raw.githubusercontent.com/checkship-deploy/checkship/main/install.sh | sudo sh
```

## With Compose

Go where the initial `compose.yml` file has been created and run:

```sh
docker compose pull && docker compose up -d
```

::: info
If you use a specific image version, you **must** update the tag in the compose file before running the above command.
:::

## With Docker

Since the configuration has been saved in the volume `checkshipdata` the first time you launched checkship, you can omit the settings here unless they have changed, in this case, you should probably check the configuration file in `checkshipdata/conf.yml`.

```sh
docker pull ghcr.io/checkship-deploy/checkship && docker rm $(docker stop $(docker ps -a -q --filter="ancestor=ghcr.io/checkship-deploy/checkship")) && docker run -d -v "/var/run/docker.sock:/var/run/docker.sock" -v "checkshipdata:/checkship/data" -v "checkshipssh:/root/.ssh" -p "8080:8080" ghcr.io/checkship-deploy/checkship
```

## From sources

Simply build the application again with the latest sources, run it and you're good to go.
