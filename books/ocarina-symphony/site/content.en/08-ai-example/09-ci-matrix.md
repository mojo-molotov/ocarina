---
title: "08.09 — CI: ai_proof_ci.yml + ai_proof_e2e.yml"
description: "The CI of ocarina-with-ai-example: a fast lint and typecheck PR, and a manual e2e with a Firefox and Chrome matrix, Heroku warm-up and stacktrace filtering."
weight: 9
date: 2026-05-20
series: ["ai-example"]
series_order: 9
tags: ["selenium"]
---

# 08.09&nbsp;—&nbsp;CI: `ai_proof_ci.yml` + `ai_proof_e2e.yml`

> Two workflows. Fast PR (lint+typecheck). Manual e2e with a **Firefox/Chrome matrix** + Heroku warm-up + ChromeDriver stacktrace filtering.

## `ai_proof_ci.yml`

```yaml
name: ai_proof CI

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:

defaults:
  run:
    shell: bash

jobs:
  lint-and-typecheck:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.14"
          allow-prereleases: true
      - uses: actions/cache@v4
        with:
          path: .venv
          key: venv-${{ runner.os }}-py${{ steps.setup-python.outputs.python-version }}-${{ hashFiles('pyproject.toml') }}
      - name: Install dependencies
        if: steps.cache-venv.outputs.cache-hit != 'true'
        run: |
          python -m venv .venv
          .venv/bin/pip install . ruff mypy mypy-extensions typing-extensions pre-commit

      - name: Ruff format check
        run: .venv/bin/ruff format src/ --check

      - name: Ruff lint
        run: .venv/bin/ruff check src/

      - name: Mypy
        run: .venv/bin/mypy src/
```

| Step              | Cmd                        |
| ----------------- | -------------------------- |
| Ruff format check | `ruff format src/ --check` |
| Ruff lint         | `ruff check src/`          |
| Mypy              | `mypy src/`                |

## `ai_proof_e2e.yml`

```yaml
name: ai_proof e2e

on:
  workflow_dispatch:

defaults:
  run:
    shell: bash

jobs:
  e2e:
    name: e2e (${{ matrix.browser }})
    runs-on: ubuntu-latest
    env:
      FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: true
      WAIT_TIMEOUT: 15
    strategy:
      fail-fast: false
      matrix:
        include:
          - browser: firefox
            driver: geckodriver
          - browser: chrome
            driver: chromedriver

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.14"
          allow-prereleases: true
      - uses: actions/cache@v4
        with:
          path: .venv
          key: venv-${{ runner.os }}-py${{ steps.setup-python.outputs.python-version }}-${{ hashFiles('pyproject.toml') }}
      - name: Install dependencies
        if: steps.cache-venv.outputs.cache-hit != 'true'
        run: |
          python -m venv .venv
          .venv/bin/pip install . ruff mypy mypy-extensions typing-extensions pre-commit

      # --- Firefox ---

      - name: Install geckodriver
        if: matrix.browser == 'firefox'
        run: |
          GECKO_VERSION=0.36.0
          wget -q https://github.com/mozilla/geckodriver/releases/download/v$GECKO_VERSION/geckodriver-v$GECKO_VERSION-linux64.tar.gz
          tar -xzf geckodriver-v$GECKO_VERSION-linux64.tar.gz
          chmod +x geckodriver

      - name: Setup Firefox
        if: matrix.browser == 'firefox'
        uses: browser-actions/setup-firefox@fcf821c621167805dd63a29662bd7cb5676c81a8

      # --- Chrome ---

      - name: Install chromedriver
        if: matrix.browser == 'chrome'
        run: |
          google-chrome-stable --version
          cp "$CHROMEWEBDRIVER/chromedriver" ./chromedriver
          ./chromedriver --version

      # --- Warm-up ---

      - name: Warm up Heroku dyno
        run: |
          # CURA runs on a Heroku dyno that sleeps after inactivity.
          # Tests hitting a cold dyno produce timeouts (false fails) and slow
          # confirmations (false passes on gap tests). Wake it explicitly
          # before any browser opens.
          curl -sf --retry 6 --retry-delay 5 --retry-all-errors \
            --max-time 30 https://katalon-demo-cura.herokuapp.com/ > /dev/null
          echo "Dyno is warm"

      # --- Run ---

      - name: Run e2e cycle
        run: |
          # ChromeDriver release builds ship without debug symbols. On errors it
          # dumps raw C++ stack frames ("#N 0x<addr> <unknown>") into the WebDriver
          # response, which Selenium surfaces as the exception message — polluting
          # both the live log and the pretty-print summary with unreadable hex noise.
          # No Python-side fix exists. Strip the frames with sed before they land.
          # pipefail preserves Python's exit code through the pipe.
          set -o pipefail
          .venv/bin/python -u src/main.py \
            --driver-path ./${{ matrix.driver }} \
            --browser ${{ matrix.browser }} \
            --workers 3 \
            --wait-timeout ${{ env.WAIT_TIMEOUT }} \
            --logger terminal+file \
            2>&1 | sed -u \
              -e '/Stacktrace:/{N;/\n#[0-9][0-9]* 0x[0-9a-f][0-9a-f]* <unknown>/{s/Stacktrace:\n[^\n]*/HIDDEN/;b};P;D}' \
              -e '/^#[0-9][0-9]* 0x[0-9a-f][0-9a-f]* <unknown>/d'

      - name: Enumerate traces
        if: always()
        run: |
          sync
          find $GITHUB_WORKSPACE/.screenshots -type f 2>/dev/null || true
          find $GITHUB_WORKSPACE/.ocarina_logs* -type f 2>/dev/null || true
          find $GITHUB_WORKSPACE/.reports -type f 2>/dev/null || true

      - name: Upload screenshots
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: screenshots-${{ matrix.browser }}
          path: .screenshots/
          retention-days: 30
          include-hidden-files: true
          if-no-files-found: error

      # … same for the logs and the reports …
```

## Analysis

### `fail-fast: false`

```yaml
strategy:
  fail-fast: false
  matrix:
    include:
      - browser: firefox
      - browser: chrome
```

`fail-fast: false`&nbsp;—&nbsp;if Firefox fails, Chrome continues. Essential: the point of the run is seeing **both** browsers, even when one fails.

### `WAIT_TIMEOUT: 15`

```yaml
env:
  WAIT_TIMEOUT: 15
```

15 seconds instead of the default 10, to absorb Heroku dyno latency.
`--wait-timeout ${{ env.WAIT_TIMEOUT }}` propagates to `main.py`.

`_REJECTION_WINDOW = 10` (in `confirmation.py`) is **not affected** by `WAIT_TIMEOUT`.

### Installing chromedriver

```bash
cp "$CHROMEWEBDRIVER/chromedriver" ./chromedriver
```

Chrome is already installed on `ubuntu-latest`, along with the matching chromedriver. We copy it. Downloading it by Chrome's exact version would end up failing, because not every version is published.

### `FORCE_..._TO_NODE24: true`

Forces GitHub Actions to use Node 24 instead of Node 16/18. A workaround&nbsp;—&nbsp;mostly an aside.

### Heroku warm-up

```bash
curl -sf --retry 6 --retry-delay 5 --retry-all-errors \
  --max-time 30 https://katalon-demo-cura.herokuapp.com/ > /dev/null
```

| Flag                 | Meaning                                  |
| -------------------- | ---------------------------------------- |
| `-s`                 | silent                                   |
| `-f`                 | fail on HTTP error                       |
| `--retry 6`          | retry 6 times on error                   |
| `--retry-delay 5`    | 5 seconds between retries                |
| `--retry-all-errors` | retry on _all_ errors (not just network) |
| `--max-time 30`      | 30s timeout per attempt                  |
| `> /dev/null`        | discard the response                     |

Worst case: `6 * (5 + 30) = 210 seconds` = ~3.5 min. Plenty to wake a dyno.

### `sed` of ChromeDriver stacktraces

```bash
.venv/bin/python -u src/main.py ... 2>&1 | sed -u \
  -e '/Stacktrace:/{N;/\n#[0-9][0-9]* 0x[0-9a-f][0-9a-f]* <unknown>/{s/Stacktrace:\n[^\n]*/HIDDEN/;b};P;D}' \
  -e '/^#[0-9][0-9]* 0x[0-9a-f][0-9a-f]* <unknown>/d'
```

```
# ChromeDriver release builds ship without debug symbols. On errors it
# dumps raw C++ stack frames ("#N 0x<addr> <unknown>") into the WebDriver
# response, which Selenium surfaces as the exception message — polluting
# both the live log and the pretty-print summary with unreadable hex noise.
# No Python-side fix exists. Strip the frames with sed before they land.
# pipefail preserves Python's exit code through the pipe.
```

ChromeDriver ships without debug symbols. On error it dumps raw C++ stack frames (`#0 0x7f3b... <unknown>`) into the WebDriver response, which Selenium surfaces as the exception message. Those frames pollute the live log and the pretty-print output. There's no Python-side fix&nbsp;—&nbsp;it's ChromeDriver's output. `sed` strips the frames before they reach the user.

`sed -u`:

- `-u`: unbuffered&nbsp;—&nbsp;real-time output, no pipe blocking.
- First `-e`: if `Stacktrace:` is followed by a C++ frame line, replace `Stacktrace:\n[content]` with `HIDDEN`.
- Second `-e`: delete the remaining C++ frame lines.

`set -o pipefail` comes first: it preserves Python's exit code through the pipe. Without it, `python ... | sed ...` returns `sed`'s exit code (always 0), masking a Python failure.

### Artifact upload

```yaml
- name: Upload screenshots
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: screenshots-${{ matrix.browser }}
    path: .screenshots/
    retention-days: 30
    include-hidden-files: true
    if-no-files-found: error
```

`if: always()` uploads even when the run failed. `name: screenshots-${{ matrix.browser }}` gives each browser its own artifact&nbsp;—&nbsp;no Firefox/Chrome collision.

`include-hidden-files: true`: without this line, the action skips folders whose name starts with a dot, and all of ours do. `if-no-files-found: error` fails the step rather than leaving an archive out.

Three artifacts per browser: `screenshots`, `logs` and `reports`, kept for 30 days.

## Output

| Test                              | Firefox          | Chrome           |
| --------------------------------- | ---------------- | ---------------- |
| `valid_login` (smoke gate)        | ✅               | ✅               |
| `Most happy paths`                | ✅               | ✅               |
| `Gap tests` (G-DATA-\*, G-SPEC-1) | ❌ (intentional) | ❌ (intentional) |
| `post_logout_bfcache_exposure`    | ✅               | ❌ (B-BROWSER-1) |
| `post_logout_frenetic_navigation` | ✅               | ❌ (B-BROWSER-1) |
| `post_logout_server_invalidation` | ✅               | ✅               |

## "_Reading the results_"

The README says it in a few lines:

> **Those four tests are red, on purpose.** They stay red until CURA is fixed. In Chrome, two more are red: after logging out, the Back button shows the medical history again. Any other red is worth your time.

The four tests: the appointment in the past, the duplicate, the two distant clinics on the same day, and the history that isn't in date order. Any other failure is a regression, or a passing network error.
