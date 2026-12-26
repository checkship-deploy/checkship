#!/usr/bin/env bash
# Starts checkship in this job, with an account that exists only here, and creates the application.
set -euo pipefail
url=http://localhost:8080
password=$(openssl rand -hex 16)
echo "::add-mask::$password"
docker run -d --name checkship -p 8080:8080 -e ADMIN_EMAIL=ci@example.com -e ADMIN_PASSWORD="$password" \
	-v /var/run/docker.sock:/var/run/docker.sock -v checkship:/checkship/data "$CHECKSHIP_IMAGE" >/dev/null
curl -sS --retry 60 --retry-delay 1 --retry-all-errors --fail "$url/api/v1/healthcheck"; echo

call() { curl -sS --fail-with-body -b cookies -c cookies -H 'Content-Type: application/json' "$@"; }
call -o /dev/null -d "$(jq -n --arg p "$password" '{email: "ci@example.com", password: $p}')" "$url/api/v1/sessions"
key=$(call -X PUT "$url/api/v1/profile/key" | jq -r .api_key)
echo "::add-mask::$key"

# The first start may already have created a target for this machine
target=$(call "$url/api/v1/targets" | jq -r '.[0].id // empty')
where='{"name": "runner", "url": "http://docker.localhost", "docker": {}}'
if [ -n "$target" ]; then
	call -o /dev/null -X PATCH -d "$where" "$url/api/v1/targets/$target"
else
	target=$(call -d "$where" "$url/api/v1/targets" | jq -r .id)
fi
app=$(call -d "$(jq -n --arg t "$target" --arg g "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY.git" '{
	name: "ci-demo", version_control: {url: $g},
	production: {target: $t, vars: {web: {DEMO_ENV: "production"}}},
	staging: {target: $t, vars: {web: {DEMO_ENV: "staging"}}}}')" "$url/api/v1/apps" | jq -r .id)
rm -f cookies # From here, only the API key: what a real pipeline has
{ echo "CHECKSHIP_URL=$url"; echo "CHECKSHIP_API_KEY=$key"; echo "CHECKSHIP_APP=$app"; } >>"$GITHUB_ENV"
echo "Application $app is ready"
