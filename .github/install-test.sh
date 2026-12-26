#!/usr/bin/env bash
# Installs checkship with install.sh on a real server, a runner of GitHub Actions, and checks that
# its backup storage works: right after, when something breaks it, and after an update.
# Usage: install-test.sh <image, in the registry of localhost:5000>
set -euo pipefail

IMAGE=$1
API=http://127.0.0.1:8080/api/v1
LATE=localhost:5000/storage:late # Pushed after checkship first asks for it
failed=0
work=$(mktemp -d)

pass() { echo "PASS  $*"; }
fail() { echo "FAIL  $*"; failed=1; }
is() { if [ "$2" = "$3" ]; then pass "$1 ($2)"; else fail "$1: got '$2', want '$3'"; fi; }
api() { curl -s -m 30 -b "$work/jar" -c "$work/jar" -H 'Content-Type: application/json' "$@"; }
storage() { sudo docker exec checkship ./checkship -c /checkship/data/conf.yml backup-storage 2>/dev/null | sed -n 's/^state=//p'; }
container() { sudo docker ps -a --filter 'name=^checkship-internal-storage-' --format '{{.Names}}' | head -n 1; }
install() { sudo CHECKSHIP_ADMIN_PASSWORD='four quiet river stones' sh "$work/install.sh" --email admin@example.com 2>&1 | tee "$work/out"; }
sign_in() { api -o /dev/null -w 'signed in: %{http_code}\n' "$API/sessions" -d '{"email":"admin@example.com","password":"four quiet river stones"}'; }

# Runs a command every second until it prints the wanted value, 90 seconds at most
until_is() {
	want=$1
	shift
	for _ in $(seq 90); do
		got=$("$@") || got=""
		if [ "$got" = "$want" ]; then break; fi
		sleep 1
	done
	echo "$got"
}

backup() {
	id=$(api "$API/apps/$app/backups" -d '{"environment":"production"}' | jq -r .id)
	until_is true backup_field '.finished_at != null' >/dev/null
}
backup_field() { api "$API/backups/$id" | jq -r "$1"; }
volume() { sudo docker run --rm -v "$1:/v" busybox:1.37 sh -c "$2"; }

sed "s#^IMAGE=.*#IMAGE=${IMAGE%:*}#; s#version=latest port#version=${IMAGE##*:} port#" install.sh >"$work/install.sh"
grep -q "^IMAGE=${IMAGE%:*}\$" "$work/install.sh" && grep -q "version=${IMAGE##*:} port" "$work/install.sh"

echo "=== 1. A new server"
install
is "the installer says that backups are ready" "$(grep -c 'wrote a file in its backup storage' "$work/out")" 1
is "the storage works" "$(storage)" ready
is "its container runs" "$(sudo docker inspect -f '{{.State.Status}}, {{.HostConfig.RestartPolicy.Name}}' "$(container)")" "running, unless-stopped"
is "the image that copies volumes is there" "$(sudo docker image inspect -f ok busybox:1.37)" ok
is "Docker starts with the server" "$(systemctl is-enabled docker)" enabled

echo "=== 2. A backup, and its restore"
sign_in
target=$(api "$API/targets" | jq -r '.[0].id')
cat >"$work/app.yml" <<'APP'
services:
  web:
    image: busybox:1.37
    command: ["sh", "-c", "echo first > /data/file; sleep infinity"]
    stop_grace_period: 1s
    volumes: ["files:/data"]
volumes:
  files:
APP
app=$(api "$API/apps" -d "{\"name\":\"shop\",\"production\":{\"target\":\"$target\"},\"staging\":{\"target\":\"$target\"}}" | jq -r .id)
number=$(api "$API/apps/$app/deployments" -d "$(jq -n --rawfile c "$work/app.yml" '{environment:"production",raw:$c}')" | jq -r .deployment_number)
deployment() { api "$API/apps/$app/deployments/$number" | jq -r .state.status; }
is "the application is deployed" "$(until_is 3 deployment)" 3
files=$(sudo docker volume ls -q | grep '_files$')
volume "$files" 'echo kept > /v/note'
backup
is "the backup succeeded" "$(backup_field '.error_code')" null
is "it is in the storage" "$(until_is true backup_field .stored)" true
first=$id
volume "$files" 'echo lost > /v/note'
api "$API/backups/$id/restore" -d '{"snapshot_first":false}' >/dev/null
until_is true backup_field '.restores[0].finished_at != null' >/dev/null
is "the restore succeeded" "$(backup_field '.restores[0].error_code')" null
is "the data is back" "$(volume "$files" 'cat /v/note')" kept

echo "=== 3. Someone removes the container of the storage"
sudo docker rm -f "$(container)" >/dev/null
is "the storage runs again before any backup" "$(until_is ready storage)" ready
sudo docker rm -f "$(container)" >/dev/null
backup
is "a backup is still made without it" "$(backup_field '.error_code')" null
is "the storage runs again by itself" "$(until_is ready storage)" ready
is "the backup is sent there" "$(until_is true backup_field .stored)" true

echo "=== 4. The installer again, with the storage stopped"
sudo docker stop "$(container)" >/dev/null
install
is "it has the storage started" "$(storage)" ready

echo "=== 5. The server restarts Docker"
sudo systemctl restart docker
is "the storage works" "$(until_is ready storage)" ready

echo "=== 6. An update, when the image of the storage can't be downloaded"
printf 'services:\n  web:\n    environment:\n      BACKUPS_STORAGE_IMAGE: %s\n' "$LATE" | sudo tee /opt/checkship/compose.override.yml >/dev/null
install
is "the installer says that backups aren't ready" "$(grep -c "The backup storage doesn't work yet" "$work/out")" 1
is "checkship is installed all the same" "$(curl -s -o /dev/null -w '%{http_code}' "$API/healthcheck")" 200
sudo docker tag versity/versitygw:v1.11.0 "$LATE"
sudo docker push -q "$LATE"
sudo docker rmi "$LATE" >/dev/null
is "it is set up once the image can be downloaded" "$(until_is ready storage)" ready
sign_in
id=$first
is "the first backup is still there" "$(api -o /dev/null -w '%{http_code}' "$API/backups/$id/download")" 200

echo "=== 7. The port of the dashboard is taken"
sudo docker run -d --name busy -p 8090:80 busybox:1.37 httpd -f >/dev/null
# shellcheck disable=SC2024 # The file is ours, not root's
if sudo sh "$work/install.sh" --port 8090 >"$work/out" 2>&1; then fail "it goes on"; else is "it says by whom" "$(grep -c 'port 8090.*already used by the container busy' "$work/out")" 1; fi

if [ "$failed" = 0 ]; then
	echo "ALL PASSED"
else
	sudo docker logs --tail 60 checkship 2>&1 || true
	echo "SOMETHING FAILED"
	exit 1
fi
