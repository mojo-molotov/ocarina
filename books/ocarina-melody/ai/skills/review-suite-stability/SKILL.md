---
name: review-suite-stability
description:
  'Replay the cycle several times per browser and check that each test keeps its documented outcome. Use when asked to verify determinism, find flaky
  tests across the suite, or check a baseline before a release or after a refactor. Skip for a single run (`review-report`) or explaining a known
  flake (`diagnose-flake-root-cause`).'
---

# Review — suite stability across replays and browsers

Runs the e2e cycle **N times per browser**, parses every per-run JSON result, builds a per-test status matrix, and surfaces deviations from the
documented expected outcome. The point is **per-test consistency**, not aggregate counts: `--workers 3` clones inflate any total, and a stable suite
is one where every test's _outcome_ matches its documented category across every replay.

Defaults: 3 replays per browser, browsers = Firefox + Chrome, source of truth = the test-strategy doc. Locally or via GA dispatch; the procedure is
the same.

The audit does not edit tests, does not silence flakes, does not retry-until-green. It runs, it reads, it reports.

## Expected outcome categories (the load-bearing dataset — sourced from the strategy doc)

Read `references/expected-outcome-categories.md` before you start: it has the details.

## Procedure

### 1. Resolve replays and browsers

Defaults: `N=3`, browsers = `firefox` `chrome`. If the user wants more replays (release-readiness pushes for 5+) or one browser only, take the
override.

### 2. Read the expected categories from the strategy doc

```bash
sed -n '/^## 7. /,/^## /p' the test-strategy doc
```

Parse the bullets under "Intentional gap fails" and "Expected cross-browser reds on chrome" for the test names. Anything not listed lands in **Pass
everywhere**.

### 3. Run the replays

**Local** (default — cheaper, faster after the password-modal fix):

```bash
# per-browser, per-replay
cd <project-root>
mkdir -p .reports/stability/<run-id>
for browser in firefox chrome; do
  for i in 1..N; do
    ./.venv/bin/python -u src/main.py \
      --driver-path <driver-for-browser> \
      --browser $browser \
      --workers 3 \
      --wait-timeout 15 \
      --logger terminal+file 2>&1 | tee .reports/stability/<run-id>/$browser-$i.txt
    # capture the JSON result before the next run overwrites
    cp .reports/json/<latest>.json .reports/stability/<run-id>/$browser-$i.json
  done
done
```

**Via GA** (canonical reference per CLAUDE.md):

```bash
# dispatch N times
for i in 1..N; do
  gh workflow run e2e.yml --ref main
done
# wait for completion, then fetch results
gh run list --workflow=e2e.yml --limit $((N * 2))   # N runs × 2 jobs
# extract JSON-result artifacts from each run's "reports-<browser>" artifact
```

The skill does not block for completion; if the user dispatches GA runs, wait for them to land (the runtime told us ~3 min per run with the current
fixes) and then parse.

### 4. Parse each per-run JSON

For each `.reports/stability/<run-id>/$browser-$i.json`, walk the nested results and produce `{test_name: status}`. Status is one of `success` /
`fail`. Strip the `[COPY N]` prefix when bucketing (a copy's outcome belongs to the underlying test).

**A green may hide a retry.** The JSON does not say it, and Ocarina erases the first attempt from the log files. Only the terminal output keeps it:

```bash
grep -B4 'Test died! Life:' .reports/stability/<run-id>/*.txt
```

Write `P*` for a test that passed after a retry, with the error of its first attempt. A `P*` is never EXPECTED PASS: if the error is about a result (a
wrong value, a page still open), it is a REGRESSION that the suite hides; otherwise it is a FLAKE.

### 5. Build the per-test matrix

For each test, build a row across replays per browser:

| Test                                     | FF-1 | FF-2 | FF-3 | CH-1 | CH-2 | CH-3 | Category             | Verdict                              |
| ---------------------------------------- | ---- | ---- | ---- | ---- | ---- | ---- | -------------------- | ------------------------------------ |
| Valid Login - John Doe                   | P    | P    | P    | P    | P    | P    | Pass everywhere      | EXPECTED PASS ✓                      |
| Appointment - Past date booking accepted | F    | F    | F    | F    | F    | F    | Intentional gap fail | EXPECTED FAIL ✓                      |
| Logout - Back-button does not restore …  | P    | P    | P    | F    | F    | F    | Chrome BFcache red   | EXPECTED CROSS-BROWSER PASS / FAIL ✓ |
| (hypothetical) Journey - Book and Verify | P    | P    | F    | P    | P    | P    | Pass everywhere      | FLAKE                                |

### 6. Classify each row per the table above

Apply the rules deterministically — no judgement here; the categories are read from the doc.

### 7. Report

Use the template and the rules in `references/report-template.md`.

### 8. Stop. The user decides.

Do not flip tests. Do not silence flakes by adding `transient_errors` entries. Do not "fix" surprise greens by editing the gap tests. Hand the report
over.

## Things this skill does NOT count

Per `CLAUDE.md` and the test-strategy doc:

- **Total pass/fail across the suite.** Meaningless under `--workers 3` clone inflation; the categories are what matter.
- **Per-run duration aggregates.** Useful elsewhere (see §A-ENV-2's note on the chrome-job time drop), not relevant to stability.
- **The `[COPY N]` clones themselves**, except as confirmation: they should match the base test.

## Investigating a flake

If the audit surfaces a flake, the next moves (none of which this skill does):

1. Read the per-run logs / screenshots for the failing replays. The autoscreen burst on failure captures four screenshots — use them.
2. Check §A-ENV-1 (shared-dyno contention) — rapid 2nd-in-a-row POSTs on `--workers 3` can flake.
3. Check whether the failing replay coincided with a Heroku cold start (the first request after dyno sleep is slow).
4. If neither, write a probe per the `empiricism` skill.

The fix path for a real flake is in CLAUDE.md → "Verify SUT behaviour" and "Evidence is local — re-derive for every new question" — not in this audit.

## When to run this skill

- Release readiness — "is the suite deterministic on `main` HEAD?". The release-baseline check.
- After a refactor — confirm nothing started to flap.
- When a single GA run looks suspicious (one surprise green) — replay to disambiguate flake from genuine fix.
- Before promising a third party that the matrix is green.

## What this skill does NOT do

- It does not run the suite once. One replay can't distinguish stable from flaky.
- It does not edit tests, `transient_errors`, or driver options to make a flake go away.
- It does not adjust the documented expected outcome — that's the strategy doc's job, edited by hand with intent.
- It does not estimate "flake rate" as a percentage. Per-test, per-browser, P/F counts only — they're more honest.
