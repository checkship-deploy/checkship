#!/usr/bin/env bash
# Deploys a commit to production with checkship and waits for the end: the job fails when the
# deployment does. Needs CHECKSHIP_URL, CHECKSHIP_APP and CHECKSHIP_API_KEY.
#   deploy-docs.sh <branch> <commit>
set -euo pipefail

[ -n "${CHECKSHIP_API_KEY:-}" ] || { echo "::error::The secret CHECKSHIP_API_KEY is missing"; exit 1; }
api="${CHECKSHIP_URL%/}/api/v1/apps/$CHECKSHIP_APP/deployments"
answer=$(mktemp)

# Prints the status code, and leaves the body in $answer. The key goes in through stdin, so it
# doesn't show in the list of processes.
call() {
	curl -sS -m 30 -o "$answer" -w '%{http_code}' -H @- -H 'Content-Type: application/json' "$@" \
		<<<"Authorization: Bearer $CHECKSHIP_API_KEY" || true
}

body=$(jq -n --arg b "$1" --arg h "$2" '{environment: "production", git: {branch: $b, hash: $h}}')
code=$(call -d "$body" "$api")
case $code in
20*) ;;
302) echo "::error::A sign-in page is in front of $api"; exit 1 ;;
401) echo "::error::checkship refused the API key"; exit 1 ;;
000 | 5*) echo "::error::The server doesn't answer ($code). If it is paused, wake it, then run this job again"; exit 1 ;;
*) echo "::error::checkship refused the deployment ($code)"; cat "$answer"; exit 1 ;;
esac

number=$(jq -r .deployment_number "$answer")
echo "Deployment #$number is queued"

for _ in $(seq 200); do
	if [ "$(call "$api/$number")" = 200 ]; then
		case $(jq .state.status "$answer") in
		2)
			error=$(jq -r .state.error_code "$answer")
			call "$api/$number/logs" >/dev/null
			cat "$answer"
			echo "::error::Deployment #$number failed: $error"
			exit 1
			;;
		3) echo "Deployment #$number is live"; exit 0 ;;
		esac
	fi
	sleep 3
done
echo "::error::Deployment #$number still runs after 10 minutes"
exit 1
