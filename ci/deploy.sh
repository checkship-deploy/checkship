#!/usr/bin/env bash
# Deploys a commit with checkship and waits for the end: the job fails when the deployment does.
#   CHECKSHIP_URL, CHECKSHIP_API_KEY, CHECKSHIP_APP, then: deploy.sh <environment> <branch> <commit>
set -euo pipefail
api="$CHECKSHIP_URL/api/v1/apps/$CHECKSHIP_APP/deployments"
call() { curl -sS --fail-with-body -H "Authorization: Bearer $CHECKSHIP_API_KEY" -H 'Content-Type: application/json' "$@"; }

body=$(jq -n --arg e "$1" --arg b "$2" --arg h "$3" '{environment: $e, git: {branch: $b, hash: $h}}')
queued=$(call -d "$body" "$api") || { echo "Refused: $queued"; exit 1; }
number=$(jq -r .deployment_number <<<"$queued")
echo "Deployment #$number to $1 is queued"
for _ in $(seq 150); do
	state=$(call "$api/$number" | jq -c .state)
	case $(jq .status <<<"$state") in
	2) call "$api/$number/logs" || true; echo "Deployment #$number failed: $(jq -r .error_code <<<"$state")"; exit 1 ;;
	3) echo "Deployment #$number is live"; exit 0 ;;
	esac
	sleep 2
done
echo "Deployment #$number still runs after 5 minutes"; exit 1
