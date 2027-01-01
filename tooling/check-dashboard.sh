#!/usr/bin/env bash
# Installs the dashboard as a user does, and builds a site with it.
#
#   tooling/check-dashboard.sh dist/npm/ocarina-dashboard-0.1.0.tgz
#   tooling/check-dashboard.sh @ocarina/dashboard@0.1.0                 from npm, with its signatures
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

dashboard="$1"
if [ -f "$1" ]; then
  cp "$1" "$work/dashboard.tgz"
  dashboard=./dashboard.tgz
fi
cp "$root/js/packages/dashboard/test/run.json" "$work/run.json"
cd "$work"
npm init --yes > /dev/null
if [ "$dashboard" = "$1" ]; then
  # From npm: it can take minutes to serve the tarball of a version that was just published.
  bash "$root/tooling/retry.sh" npm install --ignore-scripts --no-audit --no-fund --prefer-online "$dashboard"
else
  npm install --ignore-scripts --no-audit --no-fund "$dashboard"
fi
# npm signs what it serves, and keeps the proof of where it was built.
if [ "$dashboard" = "$1" ]; then npm audit signatures; fi
npx --no-install ocarina-dashboard run.json --output site
grep -q 'Add to cart' site/index.html
if grep -qi 'fueled by' node_modules/@ocarina/dashboard/README.md; then
  echo 'The npm README must not have the signature.'
  exit 1
fi
echo 'Dashboard: OK'
