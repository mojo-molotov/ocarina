# CURA Healthcare — End-to-End Test Suite

## A note to the reader

This project is an experiment in AI-driven test engineering. In the interest of honesty about how it was built:

|                  | Claude Code | Human |
| ---------------- | ----------- | ----- |
| **Code written** | 99%         | 1%    |
| **Intelligence** | 50%         | 50%   |

Almost every line was machine-written. The judgement behind it — what to test, what to distrust, when to dig and when to stop — was shared.

---

## What this is

An end-to-end functional test suite for the [CURA Healthcare Service](https://katalon-demo-cura.herokuapp.com/) demo app, built with **Selenium**
and the **Ocarina** framework (a Railway-Oriented-Programming test runner). Python 3.14+.

It exercises authentication, appointment booking, appointment history, the patient profile, and cross-feature user journeys — through a real browser,
on a Firefox + Chrome matrix, in parallel.

## What makes it different

Most public CURA test projects stop at the happy path: log in, book an appointment, assert the confirmation. This one also:

- **Reads CURA's PHP source to find real defects** — missing CSRF tokens, no server-side input validation, no booking-uniqueness check, history
  rendered in submission order, a session cookie that outlives `session_destroy()`. Each is encoded as an _intentional-fail_ test and catalogued, with
  file-and-line evidence, in [`IDENTIFIED_GAPS.md`](IDENTIFIED_GAPS.md).
- **Tests business-logic attacks** — past-date bookings, exact duplicates, geographically impossible same-day appointments.
- **Treats cross-browser divergence as a finding**, not a nuisance — e.g. Chrome's back-forward cache restoring a `no-store` authenticated page after
  logout (see `IDENTIFIED_GAPS.md` §B-BROWSER-1).

A red cell in this suite usually _means_ something. See [Reading the results](#reading-the-results).

## Key documents

| Document                                         | What it is                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| [`CLAUDE.md`](CLAUDE.md)                         | Contributor context: conventions, architecture, and the hard-won rules behind every choice.     |
| [`CURA_FRD.md`](CURA_FRD.md)                     | Reconstructed functional requirements: pages, element IDs, URL map, business rules, known bugs. |
| [`CURA_TEST_STRATEGY.md`](CURA_TEST_STRATEGY.md) | Test strategy: cycle structure, test taxonomy, coverage tables, expected pass/fail.             |
| [`IDENTIFIED_GAPS.md`](IDENTIFIED_GAPS.md)       | Source-cited technical inventory of CURA's gaps — symptom paired with the PHP evidence.         |

> **About `CURA_FRD.md`.** CURA is a public demo app — **no functional requirements document for it exists anywhere.** `CURA_FRD.md` was written
> from scratch, entirely by AI, by exploring the live application and reading its open-source PHP. It is a _reconstructed_ spec — the AI's
> reverse-engineered model of what CURA does and what a healthcare system in its place _should_ do — not an authoritative source. The "should"
> statements in it (especially the §9 gaps) are AI judgement about correct behaviour, not violations of a published requirement. The tests are
> written against this reconstruction; treat the FRD as a test artifact, not ground truth handed down from a product owner.

## Layout

```
src/
  main.py            # entrypoint — run `python src/main.py`
  pages/             # Page Object Models (+ pages/components/ for shared UI like the sidebar)
  lib/               # connectors, date/error helpers, the Ocarina adapters
  constants/         # URLs, demo credentials, transient-error types
  tests/
    scenarios/       # one scenario per file (+ data-driven families); _fragments/ for shared setup
    suites/ campaigns/ cycles/   # the Ocarina Cycle → Campaign → Suite → Test hierarchy
```

The full annotated tree lives in [`CLAUDE.md`](CLAUDE.md) and is kept in sync with the code.

## Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install . ruff mypy mypy-extensions typing-extensions pre-commit
pre-commit install --config .pre-commit-config.yaml
```

You need a **chromedriver** and/or **geckodriver** binary. Machine-specific paths go in `CLAUDE.local.md` (gitignored) — see `CLAUDE.md` for the
template. The CURA demo credentials (`John Doe` / `ThisIsNotAPassword`) are public and hardcoded; there is nothing to configure.

## Running the suite

```bash
python -u src/main.py \
  --driver-path <path/to/chromedriver> \
  --browser chrome \
  --workers 3 \
  --wait-timeout 10 \
  --logger terminal+file
```

`src/` is a source directory, not a Python package — run `main.py` directly so Python puts `src/` on `sys.path` and the bare `from constants.urls import …` / `from pages.login import …` imports resolve. Key flags (all optional with defaults):

| Flag                      | Purpose                                                           |
| ------------------------- | ----------------------------------------------------------------- |
| `--browser`               | `chrome` / `firefox` always; `edge` on Windows; `safari` on macOS |
| `--driver-path`           | Path to the matching driver binary                                |
| `--profile-path`          | Browser profile directory to start from (optional)                |
| `--workers N`             | Parallelism — always use `3` or more, never `1` (see CLAUDE.md)   |
| `--wait-timeout`          | Per-operation wait, seconds                                       |
| `--not-headless`          | Show the browser UI                                               |
| `--only` / `--exclude ID` | Filter tests by id                                                |
| `--logger`                | `mute` \| `terminal` \| `file` \| `terminal+file`                 |

## Reading the results

The suite runs against the **live** CURA build, so the outcome has stable _categories_ — not a stable total. (`--workers 3` randomly clones
single-test suites, so a raw pass/fail count is meaningless; don't track one.)

- **Most tests pass on both browsers.** That is the baseline.
- **Intentional gap fails — red on both browsers, by design.** Five tests assert a constraint a healthcare system should enforce but CURA does not
  (past-date booking, server-side date bypass, duplicate booking, geographic conflict, history ordering). They stay red until CURA is fixed; each is
  paired with a `CURA_FRD.md` §9 entry and an `IDENTIFIED_GAPS.md` row.
- **Expected cross-browser reds — red on Chrome, green on Firefox.** Two post-logout back-button tests: Chrome's back-forward cache restores the
  `no-store` history page after logout. A documented browser-behaviour finding, not a regression.

Anything red _outside_ those categories is a real regression or a transient network error. See `CURA_TEST_STRATEGY.md` §7 for the full breakdown.

## Reports

Every run with `--logger terminal+file` generates, into `.reports/` (gitignored):

- **DOCX proofs** — `.reports/docx/<run-id>/` — one document per test, embedding a screenshot at every page transition so the report replays the
  user journey.
- **JSON results** — `.reports/json/<uuid>.json` — machine-readable pass/fail per test.

## CI

| Workflow           | Trigger                      | What it does                                                                 |
| ------------------ | ---------------------------- | ---------------------------------------------------------------------------- |
| `ai_proof_ci.yml`  | every PR + pushes to `main`  | Lint + typecheck (`ruff format`, `ruff check`, `mypy`). Fast; gates merges.  |
| `ai_proof_e2e.yml` | manual (`workflow_dispatch`) | Full cycle on the Firefox + Chrome matrix, `--workers 3`, uploads artifacts. |

## License

MIT — Igor Casanova.

---

Built by [@mojo-molotov](https://github.com/mojo-molotov)  
Fueled by figatellu and Квас.
