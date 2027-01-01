#!/usr/bin/env bash
# Runs a command again until it works: a registry can take minutes to serve what was just published.
#
#   bash tooling/retry.sh npm install @ocarina/dashboard@1.2.0
#
# RETRY_TRIES and RETRY_PAUSE_S change how long: 10 tries, 30 s apart, so 5 minutes by default.
set -uo pipefail

tries="${RETRY_TRIES:-10}"
pause="${RETRY_PAUSE_S:-30}"

try=1
until "$@"; do
  if [ "$try" -ge "$tries" ]; then
    echo "::error::Still failing after $tries tries, $pause s apart: $*"
    exit 1
  fi
  echo "Try $try of $tries failed: the registry may not serve it yet. Again in $pause s."
  try=$((try + 1))
  sleep "$pause"
done
