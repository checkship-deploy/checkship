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
  --version 2.20.0      Version to run (default: latest)
  --port 8080           Port of the dashboard (default: 8080)
  --email you@mail.com  Email of the first account (asked when missing)
  --help                Show this help

The password of the first account is asked, or read from CHECKSHIP_ADMIN_PASSWORD.
EOF
}

# Colors only when someone is looking
if [ -t 1 ]; then bold=$(printf '\033[1m') green=$(printf '\033[32m') reset=$(printf '\033[0m'); else bold="" green="" reset=""; fi

STEPS=7
current=0
step() {
	current=$((current + 1))
	printf '\n%s[%s/%s] %s%s\n' "$bold" "$current" "$STEPS" "$*" "$reset"
}
ok() { printf '  %s✓%s %s\n' "$green" "$reset" "$*"; }
say() { printf '  %s\n' "$*"; }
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
		curl -fsSL https://get.docker.com -o "$script"
		sh "$script"
		rm -f "$script"
		;;
	*)
		die "don't know how to install Docker on '${os:-this system}'. Install it (https://docs.docker.com/engine/install/), then run this again"
		;;
	esac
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

	# checkship joins the network of its proxy when it starts, and can't start without it
	if docker network ls --format '{{.Name}}' | grep -q '^checkship-gateway-'; then return 0; fi

	if [ "$installed" = yes ] && [ "$domain" != "$(saved CHECKSHIP_DOMAIN)" ]; then
		die "checkship already runs here without a proxy. Open the dashboard, go to Targets > This machine > Settings,
set the address to https://$domain, wait until the target is ready, then run this again"
	fi

	if has ss && ss -ltnH | awk '{print $4}' | grep -Eq ':(80|443)$'; then
		die "ports 80 and 443 must be free to serve $domain, but something already listens on them"
	fi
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
	address=""

	if token=$(curl -fsS -m 2 -X PUT -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' "$metadata/api/token" 2>/dev/null); then
		address=$(curl -fsS -m 2 -H "X-aws-ec2-metadata-token: $token" "$metadata/meta-data/public-ipv4" 2>/dev/null) || address=""
	fi

	if [ -z "$address" ] && has ip; then
		address=$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p')
	fi

	printf '%s' "$address" | grep -Eq '^[0-9]+(\.[0-9]+){3}$' || address="<address of this server>"
	echo "$address"
}

show_summary() {
	address=$(server_address)
	line=------------------------------------------------------------

	printf '\n%s\n' "$line"
	if [ "$installed" = yes ]; then title="checkship is up to date"; else title="checkship is installed"; fi
	printf '%s%s%s%s\n\n' "$bold" "$green" "$title" "$reset"

	if [ -n "$domain" ]; then
		echo "  Open the dashboard:  ${bold}https://checkship.$domain$reset"
		echo "  Your applications:   https://<app>.$domain"
	else
		echo "  Open the dashboard:  ${bold}http://$address:$port$reset"
	fi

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
	echo "If the page doesn't open:"

	if [ -n "$domain" ]; then
		echo "  - DNS: point $domain and *.$domain to $address"
		echo "  - Firewall: open ports 80 and 443 to everyone"
		echo "  - The certificate can take a minute once both are done"
	else
		echo "  - Firewall: open port $port, to your own IP address only: it is not encrypted"
	fi

	echo
	echo "To update later, run the same command again."
	echo "$line"
}

main() {
	domain="" version=latest port="" email="" generated=no installed=no

	while [ $# -gt 0 ]; do
		case "$1" in
		--help | -h) usage; exit 0 ;;
		--domain | --version | --port | --email)
			[ -n "${2:-}" ] || die "$1 needs a value"
			case "$1" in
			--domain) domain=$2 ;;
			--version) version=${2#v} ;;
			--port) port=$2 ;;
			--email) email=$2 ;;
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
	ok "$(docker --version)"

	step "Docker Compose"
	docker compose version >/dev/null 2>&1 || install_compose
	ok "$(docker compose version)"

	step "Settings"
	if docker volume inspect checkship_data >/dev/null 2>&1; then installed=yes; fi
	check_domain
	choose_account
	mkdir -p "$DIR"
	cd "$DIR"
	write_files
	if [ "$installed" = yes ]; then ok "Existing install found, its data and account are kept"; else ok "Account: $email"; fi
	ok "Saved in $DIR"

	step "Downloading checkship $version"
	docker compose pull || die "could not download $IMAGE:$version. Check that this version exists and that the image is public"
	ok "Downloaded"

	step "Starting checkship"
	docker compose up -d
	ok "Container started"

	step "Waiting until the dashboard answers"
	wait_until_ready
	running=$(curl -fsS -m 5 "http://127.0.0.1:$port/api/v1/healthcheck" 2>/dev/null | sed -n 's/.*"version":"\([^"]*\)".*/\1/p') || running=""
	ok "It answers"

	show_summary
}

# Last line on purpose: nothing runs when the download is cut
main "$@"
