# Backups

**checkship** backs up the named volumes of an application environment and puts them back, in the same environment, in another environment or in another application. Backups are also taken on their own before **checkship** deletes data: when you delete an application or move an environment to another target.

Each backup is one `.tar.gz` archive. It is always written to **checkship**'s data folder first, then copied to the [storage](#storage) you choose: the built-in S3 server **checkship** runs for you, an S3-compatible server you run, or nothing else.

## What is backed up {#what}

Every **named volume** declared in your compose file, for the environment you back up:

```yml
services:
  db:
    image: postgres:17
    volumes:
      - dbdata:/var/lib/postgresql/data # backed up
      - ./init:/docker-entrypoint-initdb.d # bind mount: not backed up
volumes:
  dbdata:
```

The **Backups** tab of an application lists the volumes of each environment, read from its target, and the mounts a backup leaves out, with the reason:

| Mount                              | Backed up | Why                                                                               |
| ---------------------------------- | --------- | --------------------------------------------------------------------------------- |
| Named volume (`dbdata:/data`)      | Yes       | Created by compose for this environment, labelled by **checkship**                |
| Bind mount (`./cache:/cache`)      | No        | A folder on the server, not a Docker volume. Declare a named volume to include it |
| Anonymous volume (`- /data`)       | No        | It has no name to restore it under. Give it a name in the compose file            |
| External volume (`external: true`) | No        | Managed outside **checkship**                                                     |

Every template of **checkship** keeps its data in named volumes, so an application made from one is backed up whole. The log folder of Mosquitto is the one thing left out.

::: warning Passwords are not in a backup
A backup holds the files of the volumes and nothing else: no variables, no passwords, no compose file. A database keeps the password it had when it was copied. Restored into another application or environment, it opens with that old password, whatever the variables there say. Keep your passwords somewhere else too.
:::

::: tip
Named volumes are also the only data **checkship** keeps when you redeploy, so moving bind mounts to named volumes is worth it even without backups.
:::


## Taking a backup {#taking}

On the **Backups** page, every environment that keeps data has a **Back up** button. It asks once, then backs up all of its volumes with the containers stopped. To choose, use **New backup** there, or **Back up now** in the **Backups** tab of an application:

- **What to back up**: an application and its environment. The one that needs it most is chosen for you.
- **Volumes**: all of them are ticked. Untick the ones you don't need.
- **Stop its containers while copying**: on by default. The containers stop until the copy ends, then start again, so every file fits together. The page says how long that took before. Turned off, a file that changes during the copy may be saved half-written.

The page of a backup then shows its way: the volumes, the copy that was made and checked, the copy on this server, and the one in the storage. A backup that still waits can be cancelled. One that runs can't.


### How the copy works {#how}

The copy happens on the target, through the same Docker connection deployments use (`ssh://` for a remote target):

1. If asked, the running containers that use the volumes are stopped. Which ones is written down first.
2. For each volume, a helper container (`busybox:1.37` by default, see [settings](#settings)) is **created but never started**, with the volume mounted read-only. Docker streams the volume's files out of it as a tar.
3. The files go into the archive on **checkship**'s server, then the helper is removed.
4. The containers stopped in step 1 are started again, even when the copy failed. A service that doesn't stay up is named on the page of the backup and under **Needs attention**.

Nothing is written on the target's disk and no network is given to the helper. The helper image is pulled on a target the first time it backs up or restores.

If **checkship** itself is stopped or updated during a copy, it starts over when it is back: it removes the half-made file and the helper, copies again, and starts the containers it had stopped.

::: warning Databases
Leave **Stop its containers while copying** on for a database. A copy made while it writes may be one it can't start from: that happened in our tests with MariaDB. If a database must stay up, or you need point-in-time recovery, use its own tool (`pg_dump`, `mariadb-dump`, `mongodump`) on a schedule.
:::


## How far back you can go {#freshness}

The **Backups** page starts with one question: if you had to go back now, how much would you lose? Each environment that keeps data is one row, over the last 30 days. A dot is a backup, a hollow red one failed, and the bar from the newest good one to now is what would be lost. The ones that need a backup most come first:

| State            | Last good backup                                          |
| ---------------- | --------------------------------------------------------- |
| Never backed up  | None: an environment with named volumes and no backup yet |
| Warning          | Older than 7 days                                         |
| Good             | From the last 7 days                                      |

An environment whose target doesn't answer can't show its volumes. The page says how many are missing for that reason.

Below, **Needs attention** lists what you can act on, **Now** shows the backup that runs, and **Where the copies are** says how many are in one place only. The rest of the page is about a period of 7, 30 or 90 days: how many backups worked, how long they took, and the space they use. The page keeps itself up to date.

**checkship** has no backup schedule yet, and deletes no old backup on its own. To back up regularly, call the [API](#api) from a scheduled job.


## Where backups go {#storage}

Choose it on **Backups › Storage**. Whatever you choose, the archive is first written to the data folder, and every backup says where its copies are:

| State                | Meaning                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| In two places        | On this server and in the storage                                             |
| Twice on this server | The storage runs on this server too, so losing it loses both                  |
| In storage           | Sent, and the file here removed (see [keep a copy](#keep-local))              |
| On this server       | In the data folder only: there was no storage then. **Send to storage** on its page sends it now |
| Only on this server  | It could not be sent to the storage, see [below](#storage-down)               |

**If something is lost**, on the same page, says what is left if an application breaks, if this server is lost, or if the storage is.

### checkship's data folder {#data-folder}

Archives live in `<data>/backups/<application id>/<backup id>.tar.gz` (`<data>` is [`DATA_PATH`](/guide/configuration), `/checkship/data` in the official image). They are readable by **checkship**'s user only (mode `0600`). An archive is written to `<data>/backups/.partial/` first and moved into place once complete, so a crash never leaves a half archive behind.

This is enough to undo mistakes, but if the server is lost its backups are lost with it. Pick one of the storages below to keep a copy elsewhere.

### Built-in storage {#builtin}

**checkship** runs an S3 server for you on one of your targets: [versitygw](https://github.com/versity/versitygw) (Versity S3 Gateway, Apache-2.0), with its POSIX backend. Every object it stores is a plain file in a folder, so archives stay readable even without the gateway.

It is set up automatically the **first time checkship starts** when its Docker engine is available. If there is no local target yet, checkship creates one called **This machine** and runs the storage there. This does not depend on `EXPOSED_ON`; that setting is only needed if you also want checkship exposed through its proxy. If Docker is unavailable, checkship remains usable and backups stay in the data folder until storage can be configured. The [installer](/guide/installation#one-command) waits for it, and only says it is ready once **checkship** wrote a file there and read it back.

What **checkship** does on the chosen target:

- pulls and starts the separate VersityGW container in the compose project `checkship-internal-storage-<target id>` with the image `versity/versitygw:v1.11.0` by default (see [settings](#settings));
- keeps its data in the volume `checkship-internal-storage-<target id>_data`, mounted at `/data`, with one folder per bucket: `checkship-backups/<application id>/<backup id>.tar.gz`;
- generates an access key and a secret key, kept in **checkship**'s database and passed to the gateway as `ROOT_ACCESS_KEY` and `ROOT_SECRET_KEY`;
- creates the bucket `checkship-backups`, then writes, reads and deletes a small test object before showing the storage as **Working**.

To reach it, **checkship** tries these addresses in order and keeps the first that answers:

| Address                  | When it works                                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `checkship-storage:7070` | **checkship** runs in a container on the same Docker engine; checkship joins the storage's own network          |
| `s3.<target host>`       | A remote target with a URL: its proxy routes `s3.` of its domain to the storage, over HTTPS if it uses it   |
| `127.0.0.1:<port>`       | A local target, with **checkship** running directly on the Docker host; the port may move if occupied        |
| `<target host>:<port>`   | A remote target without a URL; its Docker host publishes the gateway port for checkship to reach             |


On this machine, the storage is not reachable from outside: only **checkship** is on its network.

A remote target without a URL has the gateway on one port of its host, over plain HTTP. Give the target a URL with HTTPS, or keep that port inside a private network.

A setup that failed, for example because the image could not be downloaded, says why on **Backups › Storage**. **checkship** tries again every few seconds until it works. Every minute, it also checks that the storage still answers, and starts it again if not, for example because someone removed its container. Its data is in the volume, so nothing is lost, and the backups made meanwhile are sent.

To check it from the server, with a file written, read and deleted there:

```sh
docker exec checkship ./checkship -c /checkship/data/conf.yml backup-storage
```

`state=ready` means it works. With `--again`, **checkship** sets it up again.

::: tip Put it on another server
On the server **checkship** runs on, the built-in storage protects your applications deployed elsewhere, but not **checkship** itself. The page warns you about it. Choose another target, so losing one server never loses both.
:::


A target that runs the built-in storage cannot be deleted (`target_hosts_backup_storage`), also while it still holds copies that have to [move](#moving). Move the storage first.

#### Reading archives without checkship {#builtin-recovery}

Since objects are plain files, you can copy them straight out of the volume:

```sh
docker run --rm -v checkship-internal-storage-<target id>_data:/data:ro -v "$PWD":/out busybox:1.37 \
  cp -r /data/checkship-backups /out/
```

### Your own S3-compatible storage {#external}

Any server that speaks the S3 API works. **checkship** talks to it with [minio-go](https://github.com/minio/minio-go), which sends only the checksum headers a server asks for, so self-hosted servers that reject the newer AWS SDK defaults work too.

| Field                  | What to put                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Endpoint               | Host and port, without scheme or bucket: `garage.example.com:3900`. A pasted URL loses its scheme and path      |
| Region                 | The server's region. Garage uses `garage` unless you set `s3_region`, most others accept `us-east-1`            |
| Bucket                 | Created if it does not exist                                                                                    |
| Folder prefix          | Optional. Archives go under `<prefix>/<application id>/<backup id>.tar.gz`, so several tools can share a bucket |
| Access key, secret key | A key allowed to read, write, list and delete in the bucket. Leave the secret empty to keep the saved one, as long as the access key stays the same       |
| Use HTTPS              | Off only for a server on a private network                                                                      |
| Path-style addressing  | `host/bucket/key` instead of `bucket.host/key`. Needed by most self-hosted servers                              |

Choosing a provider fills the endpoint and region for these servers:

| Server        | License    | Example endpoint                     | Region            | Notes                                                              |
| ------------- | ---------- | ------------------------------------ | ----------------- | ------------------------------------------------------------------ |
| Garage        | AGPL-3.0   | `garage.example.com:3900`            | `garage`          | Light, built for small clusters. [Setup below](#garage)            |
| SeaweedFS     | Apache-2.0 | `seaweed.example.com:8333`           | `us-east-1`       | [Setup below](#seaweedfs)                                          |
| RustFS        | Apache-2.0 | `rustfs.example.com:9000`            | `us-east-1`       | Use 1.0.0 or later: earlier releases had critical credential flaws |
| Ceph RGW      | LGPL-2.1   | `rgw.example.com:7480`               | zonegroup name    |                                                                    |
| AWS S3        | -          | `s3.eu-west-3.amazonaws.com`         | bucket region     | Path-style optional                                                |
| Cloudflare R2 | -          | `<account>.r2.cloudflarestorage.com` | `auto`            |                                                                    |
| Backblaze B2  | -          | `s3.eu-central-003.backblazeb2.com`  | from the endpoint |                                                                    |


**Test it** checks the settings without saving them, one step after the other, and shows where it stops:

| Step           | Stops with                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| It answers     | `storage_unreachable`, or `storage_certificate_invalid` when its HTTPS certificate is not valid              |
| The key works  | `storage_credentials_refused`                                                                                |
| The bucket     | `storage_bucket_refused`: it can't be used or created with this key                                          |
| Read and write | `storage_read_write_failed`: a small file is written, read back and deleted                                  |

**Save** runs the same check, and keeps the settings you had when it fails.

::: info Credentials
Keys are kept in **checkship**'s database and masked in the API (`****`), like [registry](/reference/registries) passwords. They are not encrypted at rest: protect the data folder as you would the server itself.
:::

#### Garage {#garage}

Deploy [Garage](https://garagehq.deuxfleurs.fr) as an application, on a target other than your apps' if you can. Its configuration goes in through compose `configs`, and its S3 port is published:

```yml
services:
  garage:
    image: dxflrs/garage:v2.5.0
    restart: unless-stopped
    ports:
      - "3900:3900"
    configs:
      - source: garage_toml
        target: /etc/garage.toml
    volumes:
      - meta:/var/lib/garage/meta
      - data:/var/lib/garage/data
configs:
  garage_toml:
    content: |
      metadata_dir = "/var/lib/garage/meta"
      data_dir = "/var/lib/garage/data"
      db_engine = "sqlite"
      replication_factor = 1
      rpc_bind_addr = "[::]:3901"
      rpc_public_addr = "127.0.0.1:3901"
      rpc_secret = "<openssl rand -hex 32>"
      [s3_api]
      s3_region = "garage"
      api_bind_addr = "[::]:3900"
      root_domain = ".s3.garage.localhost"
      [admin]
      api_bind_addr = "[::]:3903"
      admin_token = "<openssl rand -hex 16>"
volumes:
  meta:
  data:
```

Once it runs, give the node a role, then create a key and the bucket, with Garage's own CLI inside the container:

```sh
G="docker exec <garage container> /garage"
$G layout assign -z dc1 -c 10G "$($G node id -q | cut -d@ -f1)"
$G layout apply --version 1
$G key create checkship          # prints the Key ID and Secret key
$G bucket create checkship-backups
$G bucket allow --read --write --owner checkship-backups --key checkship
```

On **Backups › Storage**, choose **S3 storage**, **Garage** as the provider, then the endpoint (`<server>:3900`), the key and its secret. Path-style stays on.

#### SeaweedFS {#seaweedfs}

[SeaweedFS](https://github.com/seaweedfs/seaweedfs) runs its master, volume server, filer and S3 gateway in one container with `weed server`. The S3 identities go in a JSON file:

```yml
services:
  seaweed:
    image: chrislusf/seaweedfs:4.53
    restart: unless-stopped
    command:
      [
        "server",
        "-dir=/data",
        "-ip.bind=0.0.0.0",
        "-master.volumeSizeLimitMB=1024",
        "-volume.max=20",
        "-s3",
        "-s3.port=8333",
        "-s3.config=/etc/seaweedfs/s3.json",
      ]
    ports:
      - "8333:8333"
    configs:
      - source: s3_json
        target: /etc/seaweedfs/s3.json
    volumes:
      - data:/data
configs:
  s3_json:
    content: |
      {"identities": [{"name": "checkship",
        "credentials": [{"accessKey": "<access key>", "secretKey": "<secret key>"}],
        "actions": ["Admin", "Read", "Write", "List", "Tagging"]}]}
volumes:
  data:
```

On **Backups › Storage**, choose **S3 storage**, **SeaweedFS** as the provider, then the endpoint (`<server>:8333`) and the keys from the JSON file. The bucket is created by **checkship**.

::: tip Small servers
SeaweedFS reserves its volumes up front (`-master.volumeSizeLimitMB` × `-volume.max`). Lower both on a small disk.
:::


### This server only {#local-only}

No copy anywhere else. Copies that are only in the storage come back to the data folder first.

### Changing the storage {#moving}

Every backup remembers which storage holds it. When you choose another one, the copies move there one by one, in a background job (`deployment.command.move_backups`):

1. a copy is read from the storage used before and compared with its SHA-256;
2. it is sent to the new one, and its size there is checked;
3. only then is it removed from the old place.

You can restore, download and delete backups the whole time. **Still in the storage used before** says how many are left, and why one doesn't move. **checkship** keeps trying, and **Try now** doesn't wait for the next try. Keep the old storage running until nothing is left there. A built-in storage is stopped and removed once it is empty.

### Keep a copy on this server {#keep-local}

With a storage set, this is on by default: downloads and restores still work when the storage is down, at the cost of disk space on **checkship**'s server. Turned off, the file here is removed once the storage has the whole of it, and downloads and restores read from the storage. Files that are already here stay.

**checkship** never removes the last copy of a backup: if sending fails, the file here stays.

### When the storage is down {#storage-down}

A backup is never lost because the storage doesn't answer. The file stays in the data folder, and the backup says **Only on this server** with the reason.

**checkship** sends it again when it next reaches the storage. If it is the [built-in one](#builtin), it also starts it again. **Send again**, under **Needs attention** or on the page of the backup, doesn't wait for that (`deployment.command.store_backup`).


## Restoring {#restoring}

**Restore**, on the page of a backup or in its menu in the list, opens a page:

- **Into** and **Environment**: where the volumes go. It starts with where the backup came from, but any application that is not being deleted works. Volumes are matched by their **name in the compose file**, so a production backup restores into staging, or into a new application declaring the same volume names. A volume with a `name:` of its own is found by that name.
- **Volumes**: the volumes of the backup, each saying whether it replaces one that is there or is new there.
- **Back up what is there first**: on by default. The volumes about to be replaced are backed up first, so the restore can be undone with that backup. Without it there is no way back, and you have to type the name of the application.

**What happens** beside the form lists the steps. When you confirm, a background job (`deployment.command.restore_volumes`):

1. waits for any deployment of the destination environment to finish. Until then you can cancel the restore, not after;
2. reads the whole file and compares its SHA-256 with the one recorded when the backup was made: a file that changed is refused (`checksum_mismatch`) before anything else happens. The file that was checked is the one that is restored;
3. takes the safety backup if asked, and stops if that fails;
4. checks that the target has room for the data (`target_disk_full`), and that no other application uses the volumes (`volume_shared`);
5. stops the containers that use the volumes, empties each volume, copies the files back with their owners and modes, then starts the containers again and watches that they stay up.

A volume the destination does not declare yet is created the way compose would, with the same labels, so the next deployment adopts it. Deployments of the environment wait until the restore is done.

::: warning
Containers stop while their volumes are replaced: the environment is unavailable during the restore.
:::

### When a restore fails {#restore-failed}

A failed restore is **never tried again on its own**, since each attempt stops the application. Its page says which of these happened:

| Outcome              | What it means                                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Nothing was replaced | It stopped before the volumes were touched. The application runs as before                                                                    |
| It was put back      | The safety backup was restored by itself. The application runs as before                                                                      |
| It stays stopped     | The volumes are half replaced and could not be put back. **checkship** doesn't start the application on them. Restore the safety backup, or another one with all of these volumes |

If **checkship** itself is stopped or updated during a restore, the restore starts over when it is back, with the safety backup it already made.

## Downloading and uploading {#files}

**Download** gives you the archive from the data folder, or from the storage when there is no copy here. The file is named `<application>-<environment>-<date>.tar.gz` and can be opened with any `tar`:

```sh
tar -tzf blog-production-2026-11-15-1402.tar.gz
# manifest.json
# volumes/dbdata/
# volumes/dbdata/PG_VERSION
# ...
```


**Upload** adds an archive made by **checkship**, on this server or another one, to an application. Nothing is restored yet, and the file goes to the [storage](#storage) like any other backup. The server reads all of it first and refuses:

- a file over the limit (`BACKUPS_MAX_UPLOAD_SIZE`, 5gb by default): `archive_too_large`;
- one that is not a gzip file starting with a `manifest.json` in a format it knows: `manifest_missing`, `unsupported_archive_format`;
- one that is cut off or doesn't hold what its manifest says, such as a volume in two parts or the same file twice: `archive_damaged`;
- an entry that would land outside its volume, also through a link: `invalid_archive_entry`;
- a device, or a link that a file is then written through: `unsafe_archive_entry`;
- one that is far larger unpacked: more than 20 times the upload limit, or more than 5 million files: `archive_unpacked_too_large`.

::: warning
Only upload files you trust. The programs in a volume are restored as they are, and your application may run them.
:::

### Archive format {#format}

```txt
manifest.json            first entry: format version, checkship version, application id and name,
                         environment, target, volumes (compose name, Docker name, driver),
                         mounts left out
volumes/<name>/          the root of each volume, with its owner and mode
volumes/<name>/...       its files, paths relative to the volume
```

Volumes appear one after the other, in the order of the manifest. Owners, modes, times, symbolic links and hard links inside a volume are kept. Extended attributes and ACLs are not.

## Backups taken on their own {#safety-nets}

### Before deleting an application {#before-delete}

Deleting asks with **Back up volumes first**, on by default. Each environment's volumes are backed up before they are removed (**Before a deletion** in the list). A backup or restore that still runs is waited for. If a backup fails, the cleanup job fails and is [retried](/reference/jobs), and **nothing is deleted** until it succeeds, or until you [cancel the cleanup](/reference/jobs#cancellation).

The backups stay under **Backups** after the application is gone, shown as `<name> (deleted)`, and can be restored into another application. From the API: `DELETE /api/v1/apps/:id?backup_volumes=false` skips them.

### When an environment changes target {#move}

Changing the target of an environment in an application's settings shows **Move volume data to the new target**, on by default:

1. the environment is redeployed on the new target, with empty volumes;
2. the volumes on the old target are backed up (**Before a move** in the list);
3. that backup is restored on the new target, after the redeploy: containers stop, the volumes are filled, they start again;
4. the containers and volumes on the old target are removed.

Anything the application wrote on the new target between steps 1 and 3 is replaced. Turned off, the new target starts with empty volumes, and the old volumes are still backed up before removal.

Both are skipped when `BACKUPS_BEFORE_CLEANUP` is `false`, except a move you asked for.


## States {#states}

| State                    | Meaning                                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| Waiting                  | Queued, for example behind a deployment of the same environment. It can be cancelled      |
| Copying                  | The volumes are being copied                                                              |
| Sending to storage       | The copy here is done and checked, the one in the storage is on its way                   |
| One of the [places](#storage) | Done, with its size                                                                  |
| Failed                   | Nothing was saved. Its page says what happened and what to do, **Try again** runs it again |
| Cancelled                | Somebody cancelled it before it started                                                   |

Backups wait for any running deployment of the same environment and run one at a time on their own [runner](/guide/configuration#runners), so a long copy never holds back deployments or cleanups.

## Settings {#settings}

| yaml path / env name                               | Description                                                                                  | Default                     |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------- |
| backups.helper_image<br>BACKUPS_HELPER_IMAGE       | Image that mounts each volume during a copy. Any image with the usual shell commands (`sh`, `find`, `du`, `df`, `stat`, `awk`) works. It runs as root, with only the rights a copy needs | `busybox:1.37`              |
| backups.storage_image<br>BACKUPS_STORAGE_IMAGE     | Image of the built-in storage                                                                | `versity/versitygw:v1.11.0` |
| backups.max_upload_size<br>BACKUPS_MAX_UPLOAD_SIZE | Largest archive **Upload** accepts, with a unit: b, kb, mb, gb or tb (powers of 1024) | `5gb`                       |
| backups.before_cleanup<br>BACKUPS_BEFORE_CLEANUP   | Back up volumes before **checkship** removes them (application deleted, environment moved)   | `true`                      |

The storage itself (mode, target, endpoint, keys) is set on **Backups › Storage**, which also lists the two images in use.


## Errors {#errors}

| Code                          | Meaning and what to do                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `no_volumes`                  | The environment declares no named volumes, or was never deployed                                                                            |
| `volume_not_found`            | A volume asked for is not in the environment or the archive                                                                                 |
| `volume_shared`               | Another application or environment uses the volume too, and a restore would change that one. Give each its own, or leave it out              |
| `volumes_half_replaced`       | An earlier restore left the volumes half replaced. Restore all of them, or its safety backup                                                |
| `helper_image_pull_failed`    | The target could not pull the helper image: check its network and Docker Hub limits, or set `BACKUPS_HELPER_IMAGE` to an image it can reach |
| `volume_copy_failed`          | Docker refused a copy: the logs of **checkship** have the reason                                                                            |
| `server_disk_full`            | No room left where **checkship** keeps the archives                                                                                         |
| `target_disk_full`            | No room left on the target for the volumes                                                                                                  |
| `target_connect_failed`       | The target could not be reached                                                                                                             |
| `storage_unreachable`         | The storage didn't answer: check that it is on, its address and port                                                                        |
| `storage_certificate_invalid` | The HTTPS certificate of the storage is not valid                                                                                           |
| `storage_credentials_refused` | The storage refused the access key or its secret                                                                                            |
| `storage_bucket_refused`      | The key can't list or create the bucket                                                                                                     |
| `storage_read_write_failed`   | The storage didn't give back what was written                                                                                               |
| `storage_copy_incomplete`     | The storage kept only a part of the file. The copy here stays                                                                               |
| `storage_not_ready`           | The built-in storage is still starting, or failed: see **Backups › Storage**                                                                |
| `backup_store_failed`         | Sending to the storage failed for another reason: the logs of **checkship** have it                                                         |
| `checksum_mismatch`           | The archive changed since the backup was made. It is not restored                                                                           |
| `manifest_missing`            | Not a **checkship** backup                                                                                                                  |
| `unsupported_archive_format`  | Made by a newer version of **checkship**                                                                                                    |
| `archive_damaged`             | The file is cut off, or doesn't hold what it says                                                                                           |
| `archive_too_large`           | Over `BACKUPS_MAX_UPLOAD_SIZE`                                                                                                              |
| `archive_unpacked_too_large`  | Too much once unpacked, see [uploading](#files)                                                                                             |
| `invalid_archive_entry`, `unsafe_archive_entry` | An entry would land outside its volume, or is a device                                                                  |
| `backup_not_finished`         | The backup is still running: wait before deleting it                                                                                        |
| `backup_in_use`               | A restore needs this backup: wait before deleting it                                                                                        |
| `backup_already_started`      | It runs already, so it can't be cancelled any more                                                                                          |
| `cancelled`                   | Somebody cancelled it before it started                                                                                                     |
| `target_hosts_backup_storage` | The target runs the built-in storage, or still holds copies that move: wait or move it before deleting the target                           |

## API {#api}

These routes accept the [API key](/reference/api) as well as a session:

```http
# Volumes of an environment and the mounts left out
GET /api/v1/apps/:id/volumes?environment=production
# Backups of an application, newest first
GET /api/v1/apps/:id/backups
# Back up an environment ({"environment", "volumes": [] for all, "stop_containers": true if left out})
POST /api/v1/apps/:id/backups
# Add an archive (multipart: archive, optional environment)
POST /api/v1/apps/:id/backups/upload
# Every backup, including deleted applications
GET /api/v1/backups
# One backup with its restores
GET /api/v1/backups/:id
GET /api/v1/backups/:id/download
# Restore ({"app_id", "environment", "volumes", "snapshot_first"}, all optional)
POST /api/v1/backups/:id/restore
# Copy to the storage again, run a failed backup again
POST /api/v1/backups/:id/store
POST /api/v1/backups/:id/retry
DELETE /api/v1/backups/:id
# Cancel a backup or a restore that has not started
POST /api/v1/backups/:id/cancel
POST /api/v1/backups/:id/restores/:restore/cancel
```

The storage settings use the dashboard session only: `GET /api/v1/backup-storage`, `PUT /api/v1/backup-storage`, `POST /api/v1/backup-storage/test` and `POST /api/v1/backup-storage/move`.

```sh
# Back up production from CI before a risky deployment
curl -X POST -H "Authorization: Bearer <API key>" -H "Content-Type: application/json" \
  -d '{"environment": "production", "volumes": [], "stop_containers": true}' \
  https://checkship.example.com/api/v1/apps/<app id>/backups
```
