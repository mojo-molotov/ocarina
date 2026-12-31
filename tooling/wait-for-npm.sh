#!/usr/bin/env bash
# Wait until a person has approved on npm what the release staged there.
#
#   bash tooling/wait-for-npm.sh FOLDER   the folder of the .tgz files
#
# WAIT_TRIES and WAIT_PAUSE_S change how long: an hour by default.
set -euo pipefail

tries="${WAIT_TRIES:-60}"
pause="${WAIT_PAUSE_S:-60}"

for file in "$1"/*.tgz; do
  package="$(tar -xOf "$file" package/package.json | jq --raw-output '"\(.name)@\(.version)"')"
  try=1
  # Nobody but its maintainers sees a staged version: for npm view, it does not exist.
  until [ -n "$(npm view "$package" version --prefer-online 2>/dev/null)" ]; do
    if [ "$try" -eq 1 ]; then
      echo "::notice::$package waits for you: on npmjs.com, open the Staged Packages tab of your account, compare the version, then approve. While npm validates the package, the button stays grey: refresh the page."
    fi
    if [ "$try" -ge "$tries" ]; then
      echo "::error::$package is still not public. Approve it on npm, then use \"Re-run failed jobs\" on this run."
      exit 1
    fi
    try=$((try + 1))
    sleep "$pause"
  done
  echo "$package is public."
done
