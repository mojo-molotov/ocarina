#!/usr/bin/env bash
# Installs the packed dashboard as a user does, and builds a site with it.
#
#   tooling/check-dashboard.sh dist/npm/ocarina-dashboard-0.1.0.tgz
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

cp "$1" "$work/dashboard.tgz"
cp "$root/js/packages/dashboard/test/run.json" "$work/run.json"
cd "$work"
npm init --yes > /dev/null
npm install --ignore-scripts --no-audit --no-fund ./dashboard.tgz
npx --no-install ocarina-dashboard run.json --output site
grep -q 'Add to cart' site/index.html
if grep -qi 'fueled by' node_modules/@ocarina/dashboard/README.md; then
  echo 'The npm README must not have the signature.'
  exit 1
fi
echo 'Dashboard: OK'
