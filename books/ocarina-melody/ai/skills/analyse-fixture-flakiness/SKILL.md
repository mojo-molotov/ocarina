---
name: analyse-fixture-flakiness
description:
  'Instrument the setup/teardown boundary (driver pool, warm-up, login fixture, cleanup) and stress it to find flakes around the test, not in it. Use
  when setup is flaky, the login fixture is suspect, state leaks between tests, or a worker wedges. Skip for test bodies (`analyse-flakiness`) and
  watchers (`analyse-watcher-flakiness`).'
---

# Analyse fixture flakiness — instrument the setup / teardown boundary

A diagnostic skill complementary to `analyse-flakiness`. That skill hunts flakes inside test bodies; **this** skill hunts flakes in the _boundary_
machinery — everything that happens before the first test action and after the last assertion.

The boundary is where the most confusing flakes live, because their symptoms manifest _inside_ the next test (or as a wedged worker, or as a leaked
cookie). Without dedicated instrumentation, those flakes look like in-test bugs and waste an investigation budget.

## The boundary surfaces (where flakes hide)

1. Driver pool acquisition
2. Browser warm-up
3. Login fixture / authentication state
4. Base URL / starting page
5. Test body executes — out of scope here, see `analyse-flakiness`.
6. Teardown — post-action cleanup
7. Driver release back to the pool
8. Worker idle → next acquisition

Read `references/boundary-surfaces.md` before you start: it has the details.

## The mechanism

Read `references/mechanism.md` before you start: it has the details.

## Procedure

### Step 1 — Restate the hypothesis

"A wedged worker has been killing the Chrome runs about once per CI day." Or "After §A-ENV-2 was supposedly resolved, I still see the
first-action-fails pattern occasionally — is the login fixture really clean?" Or "Audit all boundary surfaces — I don't have a specific suspect."

A narrow hypothesis aims at one or two surfaces. A broad audit covers all eight.

### Step 2 — Locate the boundary machinery

```bash
grep -rn "create_drivers_pool\|setup\|teardown\|fixture" src
grep -rn "before_each\|after_each\|before_all" src
```

Ocarina's exact primitives may differ (read the framework's docs at `<gitignored>/ocarina/` if needed). Identify:

- Where the driver is acquired and released.
- Where pre-test login happens (a scenario-level fixture? a campaign-level one?).
- Where post-test cleanup happens (logout? cookie clear? navigate-home?).
- Where screenshots-on-failure are captured.

Make a note of every file you'd need to instrument.

### Step 3 — Surface the experiment plan

Use the template and the rules in `references/experiment-plan.md`.

### Step 4 — Instrument

Add log calls at the agreed surfaces. Standard shape:

```python
logger.info(
    "fixture_boundary",
    extra={
        "step": "<acquire_driver|warm_up|login|base_url_nav|teardown_logout|release|...>",
        "phase": "<enter|exit>",
        "worker_id": <id>,
        "current_url": driver.current_url if driver else None,
        "cookie_count": len(driver.get_cookies()) if driver else 0,
        "title": driver.title if driver else None,
    },
)
```

Don't dump full cookie contents (credentials / session tokens may be present). Dump counts and names; the empirical question is "did the cookie
exist?", not "what's inside".

Run `ruff format && ruff check && mypy` after the insertions — broken instrumentation that fails CI is worse than no instrumentation.

### Step 5 — Run under stress

Drive the run shape from Step 3. After each replay:

- Capture the latest log root (mtime).
- Capture the JSON report.
- Snapshot any failure screenshots (mtime-sorted).

Don't mix replays in your head. Each one is its own observation.

### Step 6 — Reconstruct the per-worker timeline

Read `references/reconstruct-the-per-worker-timeline.md` before this step: it has the details.

### Step 7 — Classify the findings

For each anomaly:

- **Chronic** — same anomaly across ≥ 2 replays. Real boundary flake.
- **One-off** — single replay. Probably noise, but record for a future pass.
- **Cross-references** — does the anomaly match `§A-ENV-1` (rapid-POST shared-dyno contention), `§A-ENV-2` (Chrome password-breach modal),
  `§B-BROWSER-1` (Chrome BFcache restore after logout), or none?

### Step 8 — Surface the findings

Use the template and the rules in `references/report-template.md`.

### Step 9 — Restore the instrumentation

```bash
git diff -- src
git checkout -- <each instrumented file>
```

Confirm the restore with a second `git diff`. Boundary instrumentation is throwaway; the _findings_ land elsewhere (a comment on the fixture, an entry
in the gap inventory, a deliberate refactor of the fixture).

If the analysis surfaced a permanent log call worth keeping (rare — production-grade fixture observability), that's a separate signed-off change, not
"leave the diff in".

### Step 10 — Stop. The user decides.

Each chronic anomaly can resolve as:

- **Fix in the fixture** — the teardown forgot to clear cookies; add it. The acquisition forgot to verify a clean driver; add a check.
- **File as gap** — the anomaly is environmental and not fixable in the suite (`A-ENV-*`).
- **Probe further** — invoke `write-a-probe` to isolate the root cause of a wedged worker.
- **Defer** — interesting but rare.

## Hard rules

- **Never commit the instrumentation.** It's a probe of the boundary. The restore is mandatory.
- **Don't dump cookie / credential contents into logs.** Counts and names only. The demo creds are public, but anything _issued by the server_
  (session tokens) shouldn't land in a log file you might paste into a PR.
- **Stress is amplification, not abuse.** Bumping workers to amplify contention is fine. Hammering a free-tier hosting instance (Heroku eco dyno,
  Fly.io free, etc.) with thousands of requests is not — respect the deployment's tier limits.
- **Multiple replays are mandatory.** A single replay's gap could be a CI hiccup. Default 5 here (one more than the in-test analysis), because
  boundary flakes are rarer per-test than in-test ones.
- **Distinguish from `analyse-flakiness`.** If a "boundary" symptom turns out to be the _test body's_ first action genuinely failing (e.g. a selector
  drift), hand off to `analyse-flakiness` or `write-a-probe`. The two skills cover adjacent territory.

## When to run this skill

- A worker wedges in CI without an obvious cause.
- First-action timeouts cluster on specific tests but the test bodies look fine.
- A test passes in isolation but fails when run after a specific other test (cross-test contamination → almost always a teardown leak).
- After a fixture refactor — verify the boundary still behaves.
- The `§A-ENV-2` symptom returns despite the clean-Chrome adapter — is the adapter actually being applied to every acquisition?

## What this skill does NOT do

- It does not choose the experiment. `diagnose-flake-root-cause` usually does, from the flake's signature, and routes here.
- It does not run automatically. The user signs off on the instrumentation plan.
- It does not leave instrumentation behind. Restore is non-optional.
- It does not fix the fixture code as part of the analysis. Fixes are a follow-up motion (often via `update-frd-and-tests` or a direct edit signed off
  by the user).
- It does not investigate in-test flakes — that's `analyse-flakiness`.
- It does not run probes (`write-a-probe`) — it surfaces the anomalies; probes are a follow-up motion.
- It does not include attack-shape inputs anywhere. Per `CLAUDE.md` → "Security testing is functional and static — never active".
