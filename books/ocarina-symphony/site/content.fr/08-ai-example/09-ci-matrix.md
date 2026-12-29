---
title: "08.09 — CI : ai_proof_ci.yml + ai_proof_e2e.yml"
description: "La CI de ocarina-with-ai-example : une PR rapide de lint et typecheck, et un e2e manuel avec matrice Firefox et Chrome, warm-up Heroku et filtrage de stacktrace."
weight: 9
date: 2026-05-20
series: ["ai-example"]
series_order: 9
tags: ["selenium"]
---

# 08.09&nbsp;—&nbsp;CI&nbsp;: `ai_proof_ci.yml` + `ai_proof_e2e.yml`

> Deux workflows. PR rapide (lint+typecheck). e2e manuel avec **matrice Firefox/Chrome** + warm-up Heroku + filtrage stacktrace ChromeDriver.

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

      # … idem pour les logs et les rapports …
```

## Analyse

### `fail-fast: false`

```yaml
strategy:
  fail-fast: false
  matrix:
    include:
      - browser: firefox
      - browser: chrome
```

`fail-fast: false` = si Firefox fail, Chrome continue. **Indispensable** pour ce projet&nbsp;: la valeur du run est de voir les **deux** browsers, même si l'un fail.

### `WAIT_TIMEOUT: 15`

```yaml
env:
  WAIT_TIMEOUT: 15
```

15 secondes (au lieu du default qui est à 10) pour absorber la latence Heroku dyno.  
`--wait-timeout ${{ env.WAIT_TIMEOUT }}` propage à `main.py`.

Rappel&nbsp;: `_REJECTION_WINDOW = 10` (dans `confirmation.py`) **n'est pas affecté** par `WAIT_TIMEOUT`.

### Installer chromedriver

```bash
cp "$CHROMEWEBDRIVER/chromedriver" ./chromedriver
```

Chrome est déjà installé sur `ubuntu-latest`, avec le chromedriver qui lui correspond. On le copie. Le télécharger d'après la version exacte de Chrome finirait par échouer, parce que toutes les versions ne sont pas publiées.

### `FORCE_..._TO_NODE24: true`

Force les GitHub Actions à utiliser Node 24 plutôt que Node 16/18. Workaround qui relève du détail ici.

### warm-up Heroku

```bash
curl -sf --retry 6 --retry-delay 5 --retry-all-errors \
  --max-time 30 https://katalon-demo-cura.herokuapp.com/ > /dev/null
```

| Flag                 | Sens                                              |
| -------------------- | ------------------------------------------------- |
| `-s`                 | silent                                            |
| `-f`                 | fail on HTTP error                                |
| `--retry 6`          | retry 6 fois sur erreur                           |
| `--retry-delay 5`    | 5 secondes entre retries                          |
| `--retry-all-errors` | retry sur _toutes_ les erreurs (pas juste réseau) |
| `--max-time 30`      | timeout 30s par tentative                         |
| `> /dev/null`        | jette la réponse                                  |

→ Au pire&nbsp;: `6 * (5 + 30) = 210 secondes` = ~3.5 min. Suffit largement pour réveiller un dyno.

### `sed` des stacktraces ChromeDriver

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

- ChromeDriver est shippé sans debug symbols.
- En cas d'erreur, ChromeDriver vomit des stack frames C++ illisibles (`#0 0x7f3b... <unknown>`) dans la réponse WebDriver.
- Selenium les prend en compte comme des messages d'exception, peu importe la forme que ça a.
- Ces horreurs sont alors logguées et polluent les logs et même le pretty-print (lorsqu'il affiche un test en échec).
- Rien à faire côté Python&nbsp;: c'est ChromeDriver lui-même.
- Résolution côté _sys_ directement&nbsp;: `sed` filtre ces lignes _avant_ qu'elles n'atteignent l'utilisateur.

`sed -u`&nbsp;:

- `-u`&nbsp;: unbuffered (sortie en temps réel, ne bloque pas les pipes).
- Premier `-e`&nbsp;: si on voit `Stacktrace:` suivi d'une ligne C++ frame, remplace `Stacktrace:\n[contenu]` par `HIDDEN`.
- Second `-e`&nbsp;: delete les lignes C++ frame qui restent.

`set -o pipefail` _avant_&nbsp;: préserve le exit code de Python à travers le pipe. Sans pipefail, `python ... | sed ...` retournerait le exit code de `sed` (toujours 0), masquant un fail Python.

### Upload des artefacts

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

`if: always()`&nbsp;: upload même si le run a fail. `name: screenshots-${{ matrix.browser }}`&nbsp;: un artefact par browser (pas de collision Firefox+Chrome).

`include-hidden-files: true`&nbsp;: sans cette ligne, l'action ignore les dossiers dont le nom commence par un point, et tous les nôtres sont dans ce cas. `if-no-files-found: error` fait échouer l'étape plutôt que de livrer une archive absente.

Trois artefacts par browser&nbsp;: `screenshots`, `logs` et `reports`, conservés 30 jours.

## Output

| Test                              | Firefox          | Chrome           |
| --------------------------------- | ---------------- | ---------------- |
| `valid_login` (smoke gate)        | ✅               | ✅               |
| `Most happy paths`                | ✅               | ✅               |
| `Gap tests` (G-DATA-\*, G-SPEC-1) | ❌ (intentional) | ❌ (intentional) |
| `post_logout_bfcache_exposure`    | ✅               | ❌ (B-BROWSER-1) |
| `post_logout_frenetic_navigation` | ✅               | ❌ (B-BROWSER-1) |
| `post_logout_server_invalidation` | ✅               | ✅               |

## «&nbsp;_Reading the results_&nbsp;»

Le README le dit en quelques lignes&nbsp;:

> **Those four tests are red, on purpose.** They stay red until CURA is fixed. In Chrome, two more are red: after logging out, the Back button shows the medical history again. Any other red is worth your time.

Les quatre tests&nbsp;: le rendez-vous dans le passé, le doublon, les deux cliniques éloignées le même jour, et l'historique qui n'est pas trié par date. Tout autre échec est une régression, ou une erreur de réseau passagère.
