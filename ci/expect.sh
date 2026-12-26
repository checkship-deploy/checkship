#!/usr/bin/env bash
# expect.sh <host> <environment>: this version answers there, through checkship's proxy.
set -euo pipefail
want=$(grep -oP 'VERSION = \K\d+' server.mjs)
got=$(curl -sS --retry 15 --retry-delay 1 --retry-all-errors --fail -H "Host: $1.docker.localhost" http://127.0.0.1/)
echo "$1: $got"
jq -e --argjson v "$want" --arg e "$2" '.version == $v and .environment == $e' <<<"$got" >/dev/null
