---
name: analyse-watcher-flakiness
description:
  'Run the suite with and without each Ocarina watcher, at several poll intervals, to catch flakes the watcher itself causes. Use when a watcher is
  suspected of a flake, for ghost screenshots, or before adding a new watcher. Skip for reading callbacks (`review-watcher-misuse`) or past emissions
  (`review-watcher-emissions`).'
---

# Analyse watcher flakiness — concurrency at the test boundary

A diagnostic skill for Ocarina's `Watcher` primitive: a background daemon thread that polls a user-defined callback while the test chain runs in the
main thread. Watchers are powerful (cookie-banner detection, console-error reporting, drift alarms) and surprising — they share a `driver` with the
main thread, their callback exceptions are swallowed by design, and their `report()` produces side effects (logs + screenshots) that interleave with
the main flow.

Distinct from:

- `analyse-flakiness` — hunts flakes in test bodies via the transient-error classifier.
- `analyse-fixture-flakiness` — hunts flakes at the setup / teardown boundary.
- **this skill** — hunts flakes in the _concurrent observer_ surface.

## The watcher failure shapes (eight)

Recall the contract (`ocarina/dsl/testing/watcher.py`): the watcher spawns a daemon, polls `callback(self)` every `poll_interval` seconds, exposes
`driver` / `cache` / `report(msg)`, **silently suppresses every callback exception**, and is joined by `stop()`. Each part of that contract is a
failure surface.

1. Concurrent driver access (the big one)
2. Swallowed callback exceptions
3. Poll interval — too tight
4. Poll interval — too loose
5. Cache pathology
6. report() racing with main-thread screenshots
7. Stop / join boundary
8. Watcher-induced false negatives

Read `references/watcher-failure-shapes.md` before you start: it has the details.

## Procedure

### Step 1 — Inventory the watchers

```bash
grep -rn "Watcher\[" src
grep -rn "watchers=" src
```

If the result is empty (currently true for the project), the skill's output is a **pre-flight checklist** for the _next_ watcher to land — useful when
reviewing a PR that introduces one. If non-empty, list each: name, callback, `poll_interval`, where attached (which scenario / suite).

### Step 2 — Restate the hypothesis

"Cookie-banner watcher is firing inconsistently in CI." Or "The new console-error watcher might be slowing test_appointment_booking." Or "Pre-flight
an audit before merging the watcher in PR #N." Or "Audit all watchers — no specific suspect."

### Step 3 — Surface the experiment plan

Use the template and the rules in `references/experiment-plan.md`.

### Step 4 — Instrument

Minimal additions, then revert at the end:

- **Lifecycle**: log lines at `start`, `stop`, every `enter_callback` / `exit_callback`, plus `len(cache)` at `stop`.
- **Screenshot tagging**: precede each `report()` with a `logger.info("[watcher: <name>] reporting <msg>")` so screenshots can be back-traced.
- **Exception visibility (audit-only)**: temporarily replace the `suppress` with
  `except Exception as exc: logger.exception("watcher callback raised")` so swallowed errors land in logs. **This is in the Ocarina source under
  `<gitignored>/ocarina/`**; the project's memory documents that path. Make the edit there, run, revert. Never commit changes to the Ocarina source
  from this skill.

Run `ruff format && ruff check && mypy` on the project side.

### Step 5 — Run the experiment passes

For each watcher × each poll interval × {with, without}: replay N times. Capture logs / reports / screenshots per pass.

Don't cross-pollinate: each combination is its own observation set.

### Step 6 — Build the per-watcher table

Read `references/build-the-per-watcher-table.md` before this step: it has the details.

### Step 7 — Surface the findings

Use the template and the rules in `references/report-template.md`.

### Step 8 — Restore everything

```bash
git diff -- src
git checkout -- <each instrumented file>

cd <gitignored>/ocarina
git diff
git checkout -- <each instrumented file>  # restore the Ocarina audit edits
cd -
```

Confirm with a final `git diff` in both trees. The watcher itself, the scenario attachment, and the Ocarina audit edits all revert. The _findings_
land elsewhere (a comment on the callback citing this analysis, a gap-inventory entry, or a deliberate PR adjusting `poll_interval` with this analysis
as the empirical basis).

### Step 9 — Stop. The user decides.

Each finding can resolve as:

- **Adjust the watcher** — change `poll_interval`, rewrite the callback for cheaper polling, swap to event-driven detection.
- **Remove the watcher** — if it costs more flake than it catches.
- **File as gap** — an adapter/driver concurrency artifact (Selenium/chromedriver, or Playwright owner-thread contention) landing in the gap
  inventory.
- **Promote** — if the watcher is solid, document its operating point in a comment on the callback
  (`# poll_interval=1.0 is the empirical safe point; see <date> analysis`).

## Hard rules

- **Never commit the instrumentation.** Project side and Ocarina side both. Restore is mandatory.
- **Never run a watcher with attack-shape side effects.** Per `CLAUDE.md` → "Security testing is functional and static — never active". A watcher that
  _probes_ the SUT (extra requests, injection-shaped reads) is out of scope; a watcher that _observes_ via the existing browser session is fine.
- **Multiple replays + with/without pairs are mandatory.** A watcher's effect on flake rate is only visible against its detached baseline.
- **Don't dump full DOM into logs.** Cache fingerprints / counts only — the same discipline as `analyse-fixture-flakiness` on cookies. Large DOM dumps
  bloat logs and may leak data shapes the test wasn't designed to expose.
- **Per-watcher reasoning, not global verdicts.** Watchers do different jobs; one might be safe at 0.1s and another unsafe at 2.0s. The table's
  per-watcher rows are the unit of conclusion.

## When to run this skill

- A PR introduces a new watcher — pre-flight the audit before merging.
- Test-body flakes appeared after a watcher was attached — strong suspicion is the watcher.
- A watcher's report rate looks suspicious in CI (zero firings ever, or sporadic firings).
- Ghost screenshots show up in `pick-screenshots` that don't match any test failure.
- Onboarding a contributor who plans to add observability — give them the failure-shape catalogue first.

## What this skill does NOT do

- It does not choose the experiment. `diagnose-flake-root-cause` usually does, from the flake's signature, and routes here.
- It does not run automatically. The user signs off on the experiment plan.
- It does not leave instrumentation behind. Both the project and Ocarina source revert.
- It does not fix the watcher. Fixes are a follow-up motion (a deliberate PR with the analysis cited).
- It does not modify the Ocarina framework's contracts (e.g. removing the callback `suppress` permanently). Audit edits there are local + reverted.
- It does not investigate in-test or boundary flakes — use `analyse-flakiness` or `analyse-fixture-flakiness`.
- It does not write a watcher. Authoring a watcher is a scenario-design decision; this skill audits existing ones.
