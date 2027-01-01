#!/usr/bin/env bash
# Checks an example as somebody who copies it would use it: on its own, in a new environment.
#
#   tooling/check-example.sh ocarina-example dist/ocarina-1.2.0-py3-none-any.whl
#
# The second argument is the Ocarina to check it with: a wheel, or a folder. Without it, PyPI gives the version that
# the example asks for.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
example="$1"
ocarina=()
if [ $# -gt 1 ]; then ocarina=("$(cd "$(dirname "$2")" && pwd)/$(basename "$2")"); fi
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

cp -R "$root/examples/$example/." "$work"
cd "$work"
rm -rf .venv
git init --quiet
git add --all

"${PYTHON:-python}" -m venv .venv
if [ -d .venv/Scripts ]; then bin=.venv/Scripts; else bin=.venv/bin; fi
"$bin/python" -m pip install --quiet --upgrade pip
# Both at once: the example can ask for a version that is not on PyPI yet.
if [ ${#ocarina[@]} -eq 0 ]; then
  # From PyPI: it can take minutes to serve a version that was just published, and pip keeps the index for 10 minutes.
  bash "$root/tooling/retry.sh" "$bin/python" -m pip install --quiet --no-cache-dir . --group dev
else
  "$bin/python" -m pip install --quiet "${ocarina[@]}" . --group dev
fi
"$bin/python" -m pip check
export PATH="$work/$bin:$PATH" PYTHONUTF8=1

mypy src/
ruff check .
pre-commit run --all-files --show-diff-on-failure
python "$root/books/ocarina-melody/ai/skills/audit-ai-setup/scripts/suite_gardener.py" --root . --strict
# Every import, and the command line.
python src/main.py --help > /dev/null
echo "$example: OK with $(python -m pip show ocarina | sed -n 's/^Version: /ocarina /p')"
