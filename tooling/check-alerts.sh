#!/usr/bin/env bash
# What Dependabot knows and nobody may have seen: run it before a release, with your own `gh`.
# It decides nothing. CONTRIBUTING.md, "Before a release", says what to do with each line.
#
#   bash tooling/check-alerts.sh
set -euo pipefail

repo="${1:-mojo-molotov/ocarina}"
root="$(cd "$(dirname "$0")/.." && pwd)"

echo 'Open alerts:'
alerts="$(gh api --paginate "repos/$repo/dependabot/alerts?state=open&per_page=100" --jq '.[] |
  "  #\(.number) \(.security_advisory.severity) \(.dependency.package.name), \(.dependency.scope // "unknown scope"), in \(.dependency.manifest_path)
     \(.security_advisory.summary)
     \(if .security_vulnerability.first_patched_version then "fixed in \(.security_vulnerability.first_patched_version.identifier)" else "NO FIX YET" end): \(.html_url)"')"
echo "${alerts:-  none}"

# Only the last try of each update counts: a later one may have worked.
echo 'Updates that Dependabot could not make, in the last 100 runs:'
failed="$(gh run list --repo "$repo" --limit 100 --json workflowName,displayTitle,conclusion,createdAt,url --jq '
  [.[] | select(.workflowName | startswith("Dependabot")) | .update = (.displayTitle | sub(" - Update #[0-9]+$"; ""))]
  | group_by(.update)[] | max_by(.createdAt) | select(.conclusion == "failure")
  | "  \(.update)\n     \(.url)"')"
echo "${failed:-  none}"

# An audit exits 1 when it finds something: that is an answer here, not a failure.
echo 'pnpm audit, the Melody:'
(cd "$root/books/ocarina-melody" && pnpm audit --json || true) | jq --raw-output '
  if .advisories == null then error("no answer from pnpm audit") else . end
  | [.advisories[] | "  \(.severity) \(.module_name) \(.findings[0].version), fixed in \(.patched_versions)\n     \(.title)\n     brought by \(.findings[0].paths[0])"]
  | if length == 0 then "  none" else .[] end'
for folder in js .github/actions/allure-history; do
  echo "npm audit, $folder:"
  (cd "$root/$folder" && npm audit --package-lock-only --json || true) | jq --raw-output '
    if .vulnerabilities == null then error("no answer from npm audit") else . end
    | [.vulnerabilities[] | "  \(.severity) \(.name) \(.range)"]
    | if length == 0 then "  none" else .[] end'
done

echo 'Overrides, which we never add:'
git -C "$root" grep --line-number --extended-regexp '^ *"?(overrides|resolutions)"? *:' -- '*package.json' '*pnpm-workspace.yaml' | sed 's/^/  /' || echo '  none'
