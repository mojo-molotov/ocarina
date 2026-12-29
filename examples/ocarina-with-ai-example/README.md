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
  rendered in submission order, a session cookie that outlives `session_destroy()`. Each is catalogued, with its evidence, in [`IDENTIFIED_GAPS.md`](IDENTIFIED_GAPS.md). Those that a user can meet also have an _intentional-fail_ test.
- **Tests business-logic attacks** — past-date bookings, exact duplicates, geographically impossible same-day appointments.
- **Treats cross-browser divergence as a finding**, not a nuisance — e.g. Chrome's back-forward cache restoring a `no-store` authenticated page after
  logout (see `IDENTIFIED_GAPS.md` §B-BROWSER-1).

A red cell in this suite usually _means_ something. See [Reading the results](#reading-the-results).

## Key documents

| Document                                         | What it is                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| [`CLAUDE.md`](CLAUDE.md) | The rules for an AI agent. Generated from the Holy Book, then the project's own part |
| [`CLAUDE.profile.md`](CLAUDE.profile.md) | What an agent may do here: an open public demo |
| [`CURA_FRD.md`](CURA_FRD.md)                     | Reconstructed functional requirements: pages, element IDs, URL map, business rules, known bugs. |
| [`CURA_TEST_STRATEGY.md`](CURA_TEST_STRATEGY.md) | Test strategy: cycle structure, test taxonomy, coverage tables, expected pass/fail.             |
| [`IDENTIFIED_GAPS.md`](IDENTIFIED_GAPS.md)       | Source-cited technical inventory of CURA's gaps — symptom paired with the PHP evidence.         |
| [`RISK_MATRIX.md`](RISK_MATRIX.md) | What could go wrong for a clinic, in order, and how hard each case is tested |

> **About `CURA_FRD.md`.** CURA is a public demo app — **no functional requirements document for it exists anywhere.** `CURA_FRD.md` was written
> from scratch, entirely by AI, by exploring the live application and reading its open-source PHP. It is a _reconstructed_ spec — the AI's
> reverse-engineered model of what CURA does and what a healthcare system in its place _should_ do — not an authoritative source. The "should"
> statements in it (especially the §9 gaps) are AI judgement about correct behaviour, not violations of a published requirement. The tests are
> written against this reconstruction; treat the FRD as a test artifact, not ground truth handed down from a product owner.

## Layout

**Keep this section in sync with the actual tree.** Any commit that adds, removes, renames, or moves a file under `src/` (or a top-level doc) updates
the block below in the same commit. A stale map misroutes confident readers. Audit:

```bash
python3 -c "
import re, pathlib
tree = {p.name for p in pathlib.Path('src').rglob('*.py') if p.name != '__init__.py'}
listed = set(re.findall(r'\b[a-z0-9_]+\.py', pathlib.Path('README.md').read_text()))
missing = tree - listed
print('missing from README.md:', sorted(missing) if missing else '(none)')
"
```

Every `src/**.py` (excluding `__init__.py`) appears below. Top-level docs (`README.md`, `CLAUDE.md`, `CURA_FRD.md`, `CURA_TEST_STRATEGY.md`,
`IDENTIFIED_GAPS.md`, `CLAUDE.profile.md`, `CLAUDE.local.md`) too.

```
README.md                              # this file
CLAUDE.md                              # rules for an AI agent: generated, then the project's own part
CLAUDE.profile.md                      # what an agent may do here (open public demo)
.ocarina-context/CLAUDE.full.md        # the full rules, opened on demand
CLAUDE.local.md                        # gitignored — machine-specific paths (create if missing)
CURA_FRD.md                            # functional requirements — read before writing tests
CURA_TEST_STRATEGY.md                  # test strategy, taxonomy, expected reds and greens
IDENTIFIED_GAPS.md                     # technical inventory of CURA gaps (source-cited)
RISK_MATRIX.md                         # product risks, by impact and likelihood
src/
  main.py                              # entrypoint — run `python src/main.py`
  pages/                               # Page Object Models (POMBase + SeleniumTitleMixin)
    login.py
    appointment.py
    confirmation.py
    history.py
    home.py
    profile.py
    components/                         # shared UI components — not pages (see "Shared UI components" rule)
      sidebar.py                       # site-wide sidebar nav (logout lives here)
  lib/
    dates.py                           # date helpers (in_days, ...)
    errors.py                          # UnexpectedResultError, KnownGapError and its subclasses, HTTP errors
    connectors/test_steps/             # thin action wrappers (closure pattern)
      login.py
      appointment.py
      confirmation.py
      history.py
      home.py
      profile.py
      sidebar.py                       # connectors for the sidebar component
    ext/ocarina/adapters/
      agnostic/act.py                  # act() wrapper; names HTTP error pages
      selenium/
        browser_navigation.py          # SeleniumBackAndForwardNavigationMixin (shared back/forward)
        cli_getters.py                 # reads SeleniumCliStoreSingleton
        create_drivers_pool.py         # drivers-pool adapter — chrome with password manager off
        logs.py                        # log + screenshot handler factories
        test_suite.py                  # TestSuite adapter (autoscreen_on_fail=True)
        test_campaign.py               # TestCampaign adapter
    ext/selenium/watchers/
      php_error_watcher.py             # reports a PHP error printed on a page, nothing else
  constants/
    booking.py                         # the facilities and programs of the booking form
    urls.py                            # CURA_URL + per-page full URLs
    credentials.py                     # DEMO_USERNAME / DEMO_PASSWORD (public demo creds)
    transient_errors.py                # the errors that are retried — never a wrong result, never a known gap
  tests/
    scenarios/                         # one scenario per file; data-driven families are the only exception
      _fragments/auth.py               # reusable pre/post fragments (e.g. login_as_demo_user)
      login/
        valid_login.py
        failed_logins.py               # data-driven: invalid / empty / wrong-case credentials
        logout.py
        post_logout_access.py
        post_logout_bfcache_exposure.py
        post_logout_frenetic_navigation.py
        post_logout_server_invalidation.py
        rapid_logout_relogin.py
        unauthenticated_appointment_access.py
        unauthenticated_history_access.py
        unauthenticated_profile_access.py
      appointment/
        book_appointments.py           # data-driven: Hongkong / Tokyo+readmission / Seoul
        datasets/booking_cases.py      # parameter matrix (BookingCase tuples)
        missing_visit_date_validation.py
        past_date_booking.py
        enter_on_visit_date_no_submit.py
        duplicate_booking.py
        overlapping_appointments.py
        saturation_booking.py
      history/
        view_history.py
        empty_history.py
      journey/
        book_and_verify_history.py
        history_ordering.py
        sidebar_navigation.py
        sidebar_login_navigation.py
      profile/
        view_profile.py
    suites/
      authentication/
        baseline.py                    # Suite "Authentication baseline" — smoke gate
        session_management.py          # Suite "Session management"
        failure_modes.py               # Suite "Failure modes"
      appointments/
        booking.py                     # Suite "Booking"
        history.py                     # Suite "History"
      profile.py                       # Suite "Profile access"
      user_journeys.py                 # Suite "Cross-feature flows"
    campaigns/
      prerequisites.py                 # Smoke campaign — TestCycle.smoke_tests_campaigns
      authentication.py
      appointments.py
      profile.py
      user_journeys.py
    cycles/
      e2e.py                           # defines E2E_CYCLE_NAME = "CURA E2E"
```

## Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install . ruff mypy mypy-extensions typing-extensions pre-commit
pre-commit install --config .pre-commit-config.yaml
```

You need a **chromedriver** and/or **geckodriver** binary. Machine-specific paths go in `CLAUDE.local.md` (gitignored) — the template is in
`.ocarina-context/CLAUDE.full.md`. The CURA demo credentials (`John Doe` / `ThisIsNotAPassword`) are public and hardcoded; there is nothing to configure.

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
- **Intentional gap fails — red on both browsers, by design.** Four tests assert a constraint a healthcare system should enforce but CURA does not (past-date booking, duplicate booking, geographic conflict, history ordering). Each fails once, with an error named after the gap. They stay red until CURA is fixed; each is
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
| `ai_proof_ci.yml`  | every PR + pushes to `main`  | The `pre-commit` hooks (`ruff`, `mypy`), then the Holy Book's suite gardener. Fast; gates merges. |
| `ai_proof_e2e.yml` | manual (`workflow_dispatch`) | Full cycle on the Firefox + Chrome matrix, `--workers 3`, uploads artifacts. |

## License

MIT — Igor Casanova.

---

Built by [@mojo-molotov](https://github.com/mojo-molotov)  
Fueled by figatellu and Квас.
