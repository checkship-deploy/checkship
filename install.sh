#!/bin/sh
# Installs checkship on a Linux server, or updates it when it is already there.
#
#   curl -fsSL https://raw.githubusercontent.com/checkship-deploy/checkship/main/install.sh | sudo sh
#
# Options go after `sh -s --`, see usage() below or docs/guide/installation.md.
set -eu
umask 022 # Whatever the server uses: only root may change what root runs

DIR=/opt/checkship
IMAGE=ghcr.io/checkship-deploy/checkship
DOCS=https://github.com/checkship-deploy/checkship/blob/main/docs/guide/installation.md

usage() {
	cat <<EOF
Installs checkship in $DIR, or updates it. Run it again at any time to update.

  --domain example.com  Serve the dashboard on https://checkship.example.com and
                        applications on https://<app>.example.com
  --address http://...  Root address of the applications, when it isn't --domain
                        (default: a name made from the IP address of this server)
  --version 2.20.0      Version to run (default: latest)
  --port 8080           Port of the dashboard (default: 8080)
  --email you@mail.com  Email of the first account (asked when missing)
  --help                Show this help

The password of the first account is asked, or read from CHECKSHIP_ADMIN_PASSWORD.
EOF
}

# Colors only when someone is looking
if [ -t 1 ]; then bold=$(printf '\033[1m') green=$(printf '\033[32m') reset=$(printf '\033[0m'); else bold="" green="" reset=""; fi

STEPS=9
current=0
step() {
	current=$((current + 1))
	printf '\n%s[%s/%s] %s%s\n' "$bold" "$current" "$STEPS" "$*" "$reset"
}
ok() { printf '  %s✓%s %s\n' "$green" "$reset" "$*"; }
say() { printf '  %s\n' "$*"; }
warn() { printf '  %s!%s %s\n' "$bold" "$reset" "$*"; }
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }
has() { command -v "$1" >/dev/null 2>&1; }

# Reads a value saved by a previous run. Values never contain a single quote.
saved() {
	[ -f "$DIR/.env" ] || return 0
	sed -n "s/^$1='\(.*\)'\$/\1/p" "$DIR/.env" | tail -n 1
}

# The script itself usually comes from stdin, so questions go through the terminal.
has_terminal() { (: </dev/tty) 2>/dev/null; }

ask() {
	printf '%s' "$1" >/dev/tty
	IFS= read -r answer </dev/tty || die "no answer"
}

ask_secret() {
	trap 'stty echo </dev/tty; exit 1' INT TERM
	stty -echo </dev/tty
	ask "$1"
	stty echo </dev/tty
	trap - INT TERM
	printf '\n' >/dev/tty
}

install_docker() {
	say "Docker is missing, installing it (this can take a few minutes)"
	# shellcheck disable=SC1091
	os=$(. /etc/os-release 2>/dev/null && echo "${ID:-}") || os=""

	case "$os" in
	amzn)
		if has dnf; then dnf install -y docker; else yum install -y docker; fi
		;;
	alpine)
		apk add --no-cache docker docker-cli-compose
		;;
	rocky | almalinux) # Not known by get.docker.com, they use the CentOS packages
		curl -fsSL https://download.docker.com/linux/centos/docker-ce.repo -o /etc/yum.repos.d/docker-ce.repo
		dnf install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
		;;
	ubuntu | debian | raspbian | fedora | centos | rhel)
		script=$(mktemp)
		curl -fsSL https://get.docker.com -o "$script" || die "could not download Docker from https://get.docker.com, check the network of this server"
		run_docker_script "$script"
		rm -f "$script"
		;;
	*)
		die "don't know how to install Docker on '${os:-this system}'. Install it (https://docs.docker.com/engine/install/), then run this again"
		;;
	esac
}

# A new server often updates itself in the background, and nothing else can be installed meanwhile
run_docker_script() {
	apt_config=$(mktemp)
	echo 'DPkg::Lock::Timeout "300";' >"$apt_config"
	tries=0
	until APT_CONFIG=$apt_config sh "$1"; do
		tries=$((tries + 1))
		[ "$tries" -lt 4 ] || die "Docker could not be installed, the reason is above. Once it is fixed, run this again"
		warn "Docker could not be installed. This server may still be updating itself: trying again in 30s"
		sleep 30
	done
	rm -f "$apt_config"
}

# Without this, neither checkship nor the applications come back when the server restarts
enable_docker() {
	if has systemctl && [ "$(systemctl is-enabled docker 2>/dev/null)" = disabled ]; then
		if systemctl enable docker >/dev/null 2>&1; then
			say "Docker did not start with this server, now it does"
		else
			warn "Docker doesn't start with this server. To change it: systemctl enable docker"
		fi
	fi
}

check_docker() {
	major=$(docker version --format '{{.Server.Version}}' 2>/dev/null | sed -n 's/^\([0-9]*\)\..*/\1/p')
	if [ -n "$major" ] && [ "$major" -lt 20 ]; then warn "This version of Docker is no longer maintained, and applications may not start. Update it"; fi

	folder=$(docker info --format '{{.DockerRootDir}}' 2>/dev/null) || folder=""
	free=$(df -Pk "${folder:-/}" 2>/dev/null | awk 'NR == 2 { print int($4 / 1024) }') || free=""
	if [ -n "$free" ] && [ "$free" -lt 2048 ]; then
		warn "Only $free MB are free in ${folder:-/}. checkship needs about 1 GB, before any application or backup"
	fi
}

start_docker() {
	if has systemctl; then
		systemctl enable --now docker
	elif has rc-service; then
		rc-update add docker default
		rc-service docker start
	fi

	tries=0
	until docker info >/dev/null 2>&1; do
		tries=$((tries + 1))
		[ "$tries" -lt 30 ] || die "Docker is installed but doesn't answer. Check it with: docker info"
		sleep 1
	done
}

# Amazon Linux has no package for the Compose plugin
install_compose() {
	say "The Compose plugin is missing, installing it"
	plugins=/usr/local/lib/docker/cli-plugins
	file=docker-compose-linux-$(uname -m)
	url=https://github.com/docker/compose/releases/latest/download/$file
	tmp=$(mktemp -d)

	curl -fsSL "$url" -o "$tmp/$file"
	curl -fsSL "$url.sha256" -o "$tmp/$file.sha256"
	(cd "$tmp" && sha256sum -c "$file.sha256" >/dev/null) || die "the Docker Compose download is corrupted, run this again"

	mkdir -p "$plugins"
	mv "$tmp/$file" "$plugins/docker-compose"
	chmod 755 "$plugins/docker-compose"
	rm -rf "$tmp"
}

choose_account() {
	# The account already exists: checkship ignores these values, keep them as they are
	if [ "$installed" = yes ]; then
		email=$(saved ADMIN_EMAIL)
		password=$(saved ADMIN_PASSWORD)
		return
	fi

	if [ -z "$email" ]; then
		has_terminal || die "no terminal to ask for the email of the first account, pass it with --email"
		ask "Email of the first account: "
		email=$answer
	fi

	case "$email" in
	*"'"* | *" "*) die "'$email' is not a valid email" ;;
	?*@?*) ;;
	*) die "'$email' is not a valid email" ;;
	esac

	password=${CHECKSHIP_ADMIN_PASSWORD:-}

	if [ -z "$password" ] && has_terminal; then
		ask_secret "Password, at least 15 characters (leave empty to generate one): "
		password=$answer
	fi

	if [ -z "$password" ]; then
		password=$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24)
		generated=yes
		say "Generated password: $password" # Now too, in case something fails before the end
	fi

	case "$password" in *"'"*) die "the password can't contain a single quote" ;; esac
	[ "${#password}" -ge 15 ] || die "the password must have at least 15 characters"
	[ "$(printf '%s' "$password" | wc -c)" -le 72 ] || die "the password is too long (72 bytes at most)"
}

check_domain() {
	[ -n "$domain" ] || return 0

	printf '%s' "$domain" | grep -Eq '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])$' ||
		die "'$domain' is not a valid domain, expected something like example.com"

	wanted=https://$domain
	# The proxy of checkship itself holds these ports once its target has an address
	if [ "$installed" = yes ] && change_address "$domain" "$(saved CHECKSHIP_DOMAIN)"; then return 0; fi

	# Versions without the local-target command: only the dashboard can change the address
	if docker network ls --format '{{.Name}}' | grep -q '^checkship-gateway-'; then return 0; fi

	if [ "$installed" = yes ] && [ "$domain" != "$(saved CHECKSHIP_DOMAIN)" ]; then
		die "the version of checkship that runs here is too old to change its address. Run this without
--domain first, which updates it, then again with --domain $domain"
	fi

	if port_taken 80 || port_taken 443; then
		die "ports 80 and 443 must be free to serve $domain, but something already listens on them"
	fi
}

port_taken() { has ss && ss -ltnH | awk '{print $4}' | grep -q ":$1\$"; }

# Docker would refuse to start checkship, without a word on what to do
check_port() {
	port_taken "$port" || return 0
	if [ -n "$(docker ps -q --filter "publish=$port" --filter label=com.docker.compose.project=checkship)" ]; then return 0; fi
	die "port $port, for the dashboard, is already used by $(port_user "$port"). Choose another one, for example: | sudo sh -s -- --port $((port + 1))"
}

# The program that listens on a port, when the system tells it
port_user() {
	name=$(docker ps --filter "publish=$1" --format '{{.Names}}' 2>/dev/null | head -n 1)
	if [ -n "$name" ]; then echo "the container $name"; return; fi
	if has ss; then name=$(ss -ltnpH 2>/dev/null | awk -v p=":$1\$" '$4 ~ p' | sed -n 's/.*users:(("\([^"]*\)".*/\1/p' | head -n 1); fi
	echo "${name:-another program}"
}

# Asks the running checkship about the target of this machine. The answers are left in
# target_state, target_address and target_error. Fails with a version that can't tell.
local_target() {
	answer=$(docker exec checkship ./checkship -c /checkship/data/conf.yml local-target "$@" 2>&1) || return 1
	target_state=$(printf '%s\n' "$answer" | sed -n 's/^state=//p')
	target_address=$(printf '%s\n' "$answer" | sed -n 's/^address=//p')
	target_error=$(printf '%s\n' "$answer" | sed -n 's/^error=//p')
	[ -n "$target_state" ]
}

# Gives an existing target the address asked for on the command line ($wanted). One that was set in
# the dashboard is never replaced, nor is any without an option: $1 is what this run was given or
# remembers, $2 what the previous run saved.
change_address() {
	local_target || return 1
	[ "$target_address" != "$wanted" ] || { wait_for_setup again; return 0; }
	[ "$1" != "$2" ] || return 0 # Changed in the dashboard since
	[ "$target_state" != none ] || die "checkship has no target for this machine. Add it in the dashboard, under Targets, with the address $wanted"

	if [ -n "$target_address" ] && [ "$target_address" != "$(saved CHECKSHIP_ADDRESS)" ] &&
		[ "$target_address" != "https://$(saved CHECKSHIP_DOMAIN)" ]; then
		die "applications already use $target_address, which was set in the dashboard. Change it there,
in Targets > This machine > Settings, to $wanted. Once the target is ready, run this again"
	fi

	if [ -z "$target_address" ] && port_taken 80; then
		die "port 80 must be free to serve $wanted, but $(port_user 80) uses it"
	fi

	case "$wanted" in
	https:*)
		case "$target_address" in https:*) ;; *) if port_taken 443; then die "port 443 must be free to serve $wanted, but $(port_user 443) uses it"; fi ;; esac
		;;
	esac

	say "Changing the address of the applications from ${target_address:-none} to $wanted"
	local_target --address "$wanted" || die "the address could not be changed: $answer"
	wait_for_setup

	if [ "$target_state" != ready ]; then
		explain_failure
		die "applications can't be served on $wanted yet, see above. The dashboard stays where it was. Run this again once it is fixed"
	fi
}

# Waits until the target is ready or failed. With "again", one that had failed gets another try:
# running the installer again is how one checks that a problem is gone.
wait_for_setup() {
	if [ "${1:-}" = again ] && [ "$target_state" = failed ]; then
		say "Its last setup failed, trying again"
		local_target --again || return 0
	fi

	tries=0
	while [ "$target_state" = configuring ] && [ "$tries" -lt 150 ]; do
		tries=$((tries + 1))
		if [ $((tries % 5)) -eq 0 ]; then say "still setting it up, $((tries * 2))s..."; fi
		sleep 2
		local_target || return 0
	done
}

explain_failure() {
	port_number=$(printf '%s' "$target_error" | grep -E 'already allocated|already in use' | sed -n 's/.*[]0-9]:\([0-9]\{1,5\}\)[^0-9].*/\1/p')

	if [ "$target_state" = configuring ]; then
		warn "Its setup is still running. Follow it in the dashboard, in Targets > This machine"
	elif [ -n "$port_number" ]; then
		warn "Port $port_number is already used by $(port_user "$port_number"), and the proxy of checkship needs it."
		say "Either stop that program, then run this again."
		say "Or keep it and route the traffic to your applications yourself: in the dashboard, open"
		say "Targets > This machine > Settings, change the address and choose \"I do it myself\"."
	else
		warn "The proxy could not be started: ${target_error:-no reason was given}"
		say "Once it is fixed, run this again, or click \"Set up again\" in Targets > This machine."
	fi
}

is_ip() { printf '%s' "$1" | grep -Eq '^[0-9]+(\.[0-9]+){3}$'; }

# Addresses that only answer inside a private network, a VPN or this machine
is_private() {
	case "$1" in
	10.* | 127.* | 169.254.* | 192.168.* | 172.1[6-9].* | 172.2[0-9].* | 172.3[01].*) return 0 ;;
	100.6[4-9].* | 100.[7-9][0-9].* | 100.1[01][0-9].* | 100.12[0-7].*) return 0 ;;
	esac
	return 1
}

# Applications get a name each, which an IP address alone can't have. sslip.io answers any name that
# contains an IP address with that address, so it works without a domain or anything to set up.
choose_address() {
	address=${address%/}

	if [ -n "$address" ]; then
		[ -z "$domain" ] || die "use --domain or --address, not both: --domain also serves the applications"
		printf '%s' "$address" | grep -Eq '^https?://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?$' ||
			die "'$address' is not a valid address, expected something like http://apps.example.com"
		host=${address#*://}
		if is_ip "${host%%:*}"; then die "applications get a name in front of the address, which an IP address can't have. Use ${address%%://*}://${host%%:*}.sslip.io"; fi

		if [ "$installed" = yes ]; then
			wanted=$address
			change_address "$address" "" || die "the version of checkship that runs here is too old to change its address. Run this without --address first, which updates it, then again with it"
		fi
		return
	fi

	[ -z "$domain" ] || return 0
	address=$(saved CHECKSHIP_ADDRESS)
	# Only for a target that doesn't exist yet: checkship never changes the one that is there
	if [ -n "$address" ] || [ "$installed" = yes ]; then return 0; fi

	if is_ip "$server"; then address=http://$server.sslip.io; else address=http://docker.localhost; fi
}

write_files() {
	exposed_on=""
	bind=""
	labels=""

	if [ -n "$domain" ]; then
		exposed_on=https://checkship@$domain
		bind=127.0.0.1: # The proxy serves the dashboard, keep the plain HTTP port private
		labels="
    labels:
      app.checkship.exposed: \"true\"
      app.checkship.subdomain: checkship"
	fi

	(
		umask 077
		cat >.env.new <<EOF
ADMIN_EMAIL='$email'
ADMIN_PASSWORD='$password'
CHECKSHIP_VERSION='$version'
CHECKSHIP_DOMAIN='$domain'
CHECKSHIP_ADDRESS='$address'
CHECKSHIP_PORT='$port'
EOF
	)
	mv .env.new .env

	if [ -f compose.yml ] && ! grep -q '^# Written by install.sh' compose.yml; then
		cp compose.yml compose.yml.bak
		say "Your previous compose.yml is saved as $DIR/compose.yml.bak"
	fi

	cat >compose.yml <<EOF
# Written by install.sh, which replaces it on each run.
# Put your own changes in compose.override.yml, next to this file.
name: checkship

services:
  web:
    image: $IMAGE:\${CHECKSHIP_VERSION:-latest}
    container_name: checkship
    restart: unless-stopped
    environment:
      ADMIN_EMAIL: \${ADMIN_EMAIL}
      ADMIN_PASSWORD: \${ADMIN_PASSWORD}
      EXPOSED_ON: "$exposed_on"
      LOCAL_TARGET_URL: "$address"
      HTTP_SECURE: ""
    ports:
      - "$bind$port:8080"$labels
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ssh:/root/.ssh
      - data:/checkship/data

volumes:
  ssh:
  data:
EOF
}

wait_until_ready() {
	tries=0
	until curl -fsS -m 5 "http://127.0.0.1:$port/api/v1/healthcheck" >/dev/null 2>&1; do
		tries=$((tries + 1))

		if [ "$tries" -ge 90 ]; then
			docker compose logs --tail 30 web >&2
			die "checkship did not start, its last logs are above"
		fi

		if [ $((tries % 5)) -eq 0 ]; then say "still starting, $((tries * 2))s..."; fi
		sleep 2
	done
}

# The address people reach this server at. Clouds such as AWS only give a private one to the
# machine itself, the public one comes from their metadata service (nothing leaves the network).
server_address() {
	metadata=http://169.254.169.254/latest
	metadata2="http://169.254.169.254/metadata/instance/network/interface/0/ipv4/ipAddress/0/publicIpAddress?api-version=2021-02-01&format=text"
	found=""

	if token=$(curl -fsS -m 2 -X PUT -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' "$metadata/api/token" 2>/dev/null); then
		found=$(curl -fsS -m 2 -H "X-aws-ec2-metadata-token: $token" "$metadata/meta-data/public-ipv4" 2>/dev/null) || found=""
	fi

	if [ -z "$found" ] && has ip; then
		found=$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p')
	fi

	# Google Cloud and Azure: only asked when the machine knows no public address
	if [ -z "$found" ] || is_private "$found"; then
		public=$(curl -fsS -m 2 -H 'Metadata-Flavor: Google' "http://169.254.169.254/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip" 2>/dev/null) || public=""
		is_ip "$public" || public=$(curl -fsS -m 2 -H 'Metadata: true' "$metadata2" 2>/dev/null) || public=""
		if is_ip "$public"; then found=$public; fi
	fi

	is_ip "$found" || found="<address of this server>"
	echo "$found"
}

prepare_target() {
	if ! local_target; then
		warn "This version can't tell. See Targets > This machine in the dashboard"
		target_state=unknown target_address=""
		return
	fi

	if [ "$installed" = yes ]; then wait_for_setup again; else wait_for_setup; fi

	if [ "$target_state" = none ]; then
		warn "checkship has no target for this machine. Add it in the dashboard, under Targets, to deploy here"
	elif [ -z "$target_address" ] && [ "$target_state" = ready ]; then
		ok "Ready. Applications get no address from checkship: this target has none"
		say "To give them one, open Targets > This machine > Settings > Address in the dashboard,"
		if is_ip "$server" && ! port_taken 80; then say "or run the same command with: | sudo sh -s -- --address http://$server.sslip.io"; else say "once nothing else uses port 80."; fi
	elif [ "$target_state" = ready ]; then
		ok "Ready, applications are served on ${target_address%%://*}://<app>.${target_address#*://}"
		check_names
	else
		explain_failure
	fi
}

# A name that leads nowhere looks like a broken application
check_names() {
	host=${target_address#*://}
	host=${host%%:*}
	case "$host" in localhost | *.localhost) return 0 ;; esac
	has getent || return 0

	if ! getent hosts "checkship-test.$host" >/dev/null 2>&1; then
		case "$host" in
		*.sslip.io)
			warn "This server doesn't find names such as app.$host. Some routers and DNS servers refuse"
			say "names of private addresses. If your browser doesn't find them either, use your own domain."
			;;
		*) warn "The DNS doesn't know names such as app.$host yet: point *.$host to $server" ;;
		esac
	fi
}

# Asks the running checkship whether the storage of the backups works. The answers are left in
# storage_mode, storage_state, storage_error and helper_image. Fails with a version that can't tell.
backup_storage() {
	answer=$(docker exec checkship ./checkship -c /checkship/data/conf.yml backup-storage "$@" 2>&1) || return 1
	storage_mode=$(printf '%s\n' "$answer" | sed -n 's/^mode=//p')
	storage_state=$(printf '%s\n' "$answer" | sed -n 's/^state=//p')
	storage_error=$(printf '%s\n' "$answer" | sed -n 's/^error=//p')
	helper_image=$(printf '%s\n' "$answer" | sed -n 's/^helper_image=//p')
	[ -n "$storage_state" ]
}

# checkship sets its storage up by itself, and tries again when it can't. An update also takes it a
# moment to reach it again.
prepare_backups() {
	if ! backup_storage; then
		warn "This version can't tell. See Backups > Storage in the dashboard"
		storage_state=unknown
		return
	fi

	if ! docker image inspect "$helper_image" >/dev/null 2>&1; then
		docker pull -q "$helper_image" >/dev/null || warn "$helper_image, which copies the files of a backup, could not be downloaded. The first backup tries again"
	fi

	# Nothing was saved, so nothing is tried again before the next start
	if [ "$storage_state" = none ]; then
		say "Its storage could not be prepared when checkship started, trying again"
		docker compose restart web >/dev/null 2>&1 || true
		wait_until_ready
		backup_storage || true
	fi

	tries=0
	while [ "$storage_state" != ready ] && [ "$storage_state" != none ]; do
		tries=$((tries + 1))
		# The first download can be slow. A failure that lasts needs someone.
		if [ "$storage_state" = configuring ]; then limit=150; else limit=30; fi
		[ "$tries" -le "$limit" ] || break
		if [ "$tries" -eq 5 ] && [ "$storage_state" = unreachable ] && [ "$storage_mode" = builtin ]; then backup_storage --again || true; fi
		if [ $((tries % 5)) -eq 0 ]; then say "not ready yet, $((tries * 2))s..."; fi
		sleep 2
		backup_storage || true
	done

	if [ "$storage_state" = ready ]; then
		case "$storage_mode" in
		builtin) ok "Ready. checkship wrote a file in its backup storage and read it back" ;;
		external) ok "Ready. checkship wrote a file in the S3 storage you chose and read it back" ;;
		*) ok "Ready. Backups stay in the data folder of checkship, as you chose" ;;
		esac
		return
	fi

	explain_storage
}

explain_storage() {
	reason=""
	if [ "$storage_mode" != external ]; then
		reason=$(docker logs --tail 300 checkship 2>&1 | grep -E 'backup storage not ready|could not prepare the backup storage' | tail -n 1 | cut -c 1-500) || reason=""
	fi

	case "$storage_state" in
	configuring) warn "The setup of the backup storage is still running. Follow it in the dashboard, in Backups > Storage" ;;
	none) warn "The backup storage could not be prepared: ${reason:-no reason was given}" ;;
	*) warn "The backup storage doesn't work yet: ${reason:-${storage_error:-no reason was given}}" ;;
	esac

	say "Until it works, backups stay on this server, in the data folder of checkship."
	if [ "$storage_state" = none ]; then say "Once it is fixed, run this again."; else say "checkship keeps trying, and sends them there once it does."; fi
}

# checkship joined the network of the proxy when it started, unless the proxy wasn't there yet
attach_dashboard() {
	if [ -z "$domain" ] || [ "$target_state" != ready ] || [ "$target_address" != "https://$domain" ]; then return 0; fi

	for _ in 1 2 3 4 5; do
		code=$(curl -ksS -m 5 -o /dev/null -w '%{http_code}' --resolve "checkship.$domain:443:127.0.0.1" "https://checkship.$domain/api/v1/healthcheck" 2>/dev/null) || code=000
		[ "$code" != 200 ] || return 0
		sleep 2
	done

	docker compose restart web >/dev/null 2>&1 || return 0
	wait_until_ready
}

show_summary() {
	line=------------------------------------------------------------

	printf '\n%s\n' "$line"
	if [ "$installed" = yes ]; then title="checkship is up to date"; else title="checkship is installed"; fi
	printf '%s%s%s%s\n\n' "$bold" "$green" "$title" "$reset"

	if [ -n "$domain" ]; then
		dashboard=${target_address:-https://$domain} # The address may have changed in the dashboard since
		echo "  Open the dashboard:  ${bold}${dashboard%%://*}://checkship.${dashboard#*://}$reset"
	else
		echo "  Open the dashboard:  ${bold}http://$server:$port$reset"
	fi

	case "$target_state" in
	ready)
		if [ -n "$target_address" ]; then
			echo "  Your applications:   ${target_address%%://*}://<app>.${target_address#*://}"
		else
			echo "  Your applications:   no address from checkship, you route the traffic"
		fi
		;;
	unknown | none) ;;
	*) echo "  Your applications:   ${bold}not reachable yet$reset, see step 8 above" ;;
	esac

	case "$storage_state" in
	ready)
		case "$storage_mode" in
		builtin) echo "  Your backups:        ready, see Backups in the dashboard" ;;
		external) echo "  Your backups:        ready, copied to the S3 storage you chose" ;;
		*) echo "  Your backups:        kept in the data folder of checkship, as you chose" ;;
		esac
		;;
	unknown) ;;
	*) echo "  Your backups:        ${bold}on this server only for now$reset, see step 9 above" ;;
	esac

	if [ "$installed" = no ]; then
		echo "  Email:               $email"
		if [ "$generated" = yes ]; then
			echo "  Password:            $password"
		else
			echo "  Password:            the one you chose"
		fi
	fi

	echo "  Version:             ${running:-$version}"
	echo "  Files:               $DIR"
	echo
	echo "Ports to open, and what else to check if a page doesn't open:"

	if [ -n "$domain" ]; then
		echo "  - DNS: point $domain and *.$domain to $server"
		echo "  - Firewall: open ports 80 and 443 to everyone"
		echo "  - The certificate can take a minute once both are done"

		if [ "$target_state" != ready ]; then
			echo "  - Until the proxy runs, the dashboard only answers on this server. From your computer:"
			echo "    ssh -L $port:127.0.0.1:$port <user>@$server   then open http://localhost:$port"
		fi
	else
		echo "  - Firewall: open port $port, to your own IP address only: it is not encrypted"

		case "$target_address" in
		http://*) echo "  - Firewall: open port 80, to everyone who visits your applications" ;;
		https://*) echo "  - Firewall: open ports 80 and 443 to everyone, for your applications" ;;
		esac

		case "$target_address" in
		*.sslip.io) show_sslip ;;
		*.localhost) echo "  - Addresses in .localhost only open in a browser on this very machine" ;;
		esac
	fi

	echo
	echo "To update later, run the same command again."
	echo "$line"
}

show_sslip() {
	ip=${target_address#*://}
	ip=${ip%.sslip.io}

	if is_private "$ip"; then
		echo "  - $ip is a private address: applications only open on the same network. If this server"
		echo "    has a public address too, change it in Targets > This machine > Settings"
	elif is_ip "$server" && [ "$ip" != "$server" ]; then
		echo "  - This server is now at $server, but applications still use $ip. To change it, run the"
		echo "    same command with: | sudo sh -s -- --address http://$server.sslip.io"
	fi

	echo
	echo "sslip.io is a free service that finds this server from the IP address in the name."
	echo "Applications are not encrypted there, so Chrome asks before it opens them: \"Continue to site\""
	echo "does. For https and your own names, use --domain, or change the address at any time in"
	echo "Targets > This machine > Settings."
}

main() {
	domain="" version=latest port="" email="" address="" generated=no installed=no

	while [ $# -gt 0 ]; do
		case "$1" in
		--help | -h) usage; exit 0 ;;
		--domain | --version | --port | --email | --address)
			[ -n "${2:-}" ] || die "$1 needs a value"
			case "$1" in
			--domain) domain=$2 ;;
			--version) version=${2#v} ;;
			--port) port=$2 ;;
			--email) email=$2 ;;
			--address) address=$2 ;;
			esac
			shift 2
			;;
		*) die "unknown option $1, see --help" ;;
		esac
	done

	step "Checking this server"
	[ "$(uname -s)" = Linux ] || die "this installs checkship on Linux servers only, see $DOCS"
	[ "$(id -u)" -eq 0 ] || die "run it as root: curl ... | sudo sh"
	case "$(uname -m)" in
	x86_64 | aarch64 | arm64) ;;
	*) die "there is no checkship image for $(uname -m), only for x86_64 and arm64" ;;
	esac
	has curl || die "curl is required"

	domain=${domain:-$(saved CHECKSHIP_DOMAIN)}
	port=${port:-$(saved CHECKSHIP_PORT)}
	port=${port:-8080}
	case "$port" in *[!0-9]*) die "'$port' is not a valid port" ;; esac
	case "$version" in *[!A-Za-z0-9._-]*) die "'$version' is not a valid version" ;; esac

	ok "Linux $(uname -m), running as root"

	step "Docker"
	has docker || install_docker
	docker info >/dev/null 2>&1 || start_docker
	enable_docker
	check_docker
	ok "$(docker --version)"

	step "Docker Compose"
	docker compose version >/dev/null 2>&1 || install_compose
	ok "$(docker compose version)"

	step "Settings"
	if docker volume inspect checkship_data >/dev/null 2>&1; then installed=yes; fi
	server=$(server_address)
	check_port
	check_domain
	choose_address
	choose_account
	mkdir -p "$DIR"
	cd "$DIR"
	write_files
	docker compose config -q || die "Docker can't use $DIR/compose.yml, the reason is above. The one installed with snap can't read this folder: checkship needs the one of https://docs.docker.com/engine/install/"
	if [ "$installed" = yes ]; then ok "Existing install found, its data and account are kept"; else ok "Account: $email"; fi
	ok "Saved in $DIR"

	step "Downloading checkship $version"
	docker compose pull || die "could not download $IMAGE:$version, the reason is above. Check that this version exists, the network of this server and its free space"
	ok "Downloaded"

	step "Starting checkship"
	docker compose up -d || die "checkship could not be started, the reason is above. Once it is fixed, run this again"
	ok "Container started"

	step "Waiting until the dashboard answers"
	wait_until_ready
	running=$(curl -fsS -m 5 "http://127.0.0.1:$port/api/v1/healthcheck" 2>/dev/null | sed -n 's/.*"version":"\([^"]*\)".*/\1/p') || running=""
	ok "It answers"

	step "Preparing this machine for your applications"
	prepare_target
	attach_dashboard

	step "Preparing the backups"
	prepare_backups

	show_summary
}

# Last line on purpose: nothing runs when the download is cut
main "$@"
