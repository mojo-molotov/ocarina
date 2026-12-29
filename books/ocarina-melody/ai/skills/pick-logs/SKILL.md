---
name: pick-logs
description:
  "List the latest Ocarina run logs, sorted by modification time, never by name. Use when asked for the latest log, a failing test's log, the log that
  mentions a screenshot, or a test's act-by-act trail. Skip for DOCX/JSON reports (`pick-reports`) and screenshots (`pick-screenshots`)."
---

# Pick logs — by mtime, never by directory name

Same rule as `pick-screenshots`. Each cycle run produces a directory tree like:

```
<configured-logs-root>/
  <SUT-NAME> E2E/
    <Campaign name>/
      <Suite name>/
        <Test name>.log
        [COPY 1] <Test name>.log     # if --workers N produced clones
        ...
```

The first run writes to `.ocarina_logs/`, the next ones to `.ocarina_logs_<random>/`. **The names do not sort by date**, and a pattern such as
`.ocarina_logs_*` misses the first run.

## Run the script

`scripts/latest_run.py` of this skill finds the runs, reads the dates inside the logs, and ties each test to its log, its screenshots and the reports
of the same run. It only reads.

```bash
python scripts/latest_run.py --root <suite> --runs              # every run, newest first
python scripts/latest_run.py --root <suite>                     # the latest run, test by test
python scripts/latest_run.py --root <suite> --failed            # only what failed
python scripts/latest_run.py --root <suite> --run 1             # the run before
python scripts/latest_run.py --root <suite> --shot <name>.png   # the test of a screenshot
```

- **The status comes from the JSON result** of the run. Without it, the script writes `FAIL?`: a `🛑` in a log may be an attempt that a retry saved.
- **Several recent runs?** Show the list and let the user pick.
- **No log folder?** No run has written logs, or the logger was `mute` or `terminal`. Say so and stop.
- **Logs elsewhere?** The suite passes its own `base_dir` to `create_matching_logger`. Read the call in `main.py`; the script does not look there.

A `[COPY N]` test is the same test, repeated by `--workers`.

## Surface — structured table

Output:

```markdown
# Logs — `<latest log root>` (top N by mtime)

| #   | Test                                                             | Status | Modified            | Size   | Path        |
| --- | ---------------------------------------------------------------- | ------ | ------------------- | ------ | ----------- |
| 1   | Logout - Session Cleared (via sidebar link)                      | PASS   | 2026-05-15 18:42:30 | 1.2 KB | <full path> |
| 2   | Logout - Back-button does not restore authenticated history view | FAIL   | 2026-05-15 18:41:53 | 6.8 KB | <full path> |
| 3   | (COPY 1 of above)                                                | FAIL   | 2026-05-15 18:41:54 | 6.5 KB | <full path> |
| 4   | Logout - Server-side session invalidation enforced on reload     | PASS   | 2026-05-15 18:42:02 | 1.4 KB | <full path> |
| ... | ...                                                              | ...    | ...                 | ...    | ...         |
```

Always include:

- **Test** — the test name; mark `(COPY N of above)` for the `--workers` clones grouped under the base.
- **Status** — PASS / FAIL inferred from the log content (presence of `🛑` or `Traceback`).
- **Modified** — mtime; this is the sort key.
- **Size** — the failing logs tend to be larger (the traceback adds bytes); useful as a glance signal.
- **Path** — absolute, so the user can copy-paste into a Read call.

## Opening a log

Reading a log is a separate motion (open the full path). The skill produces the listing; the user picks which to open.

A common pattern when investigating a failure: open the failing test's log (full), then open the autoscreen-burst screenshots it cites (via
`pick-screenshots`'s cross-reference). The log gives chronology + cause; the shots give visual state.

## Stop. The user decides what to open.

Like `pick-screenshots`, this is a navigation skill. The user reads the surfaced log files themselves.

## When to run this skill

- The user asks: "show me the latest log", "what did test X log?", "which tests failed in the last run?", "what's the trail for that screenshot?"
- After a local cycle run, before reviewing.
- When `review-suite-stability` surfaces a flake or surprise green/red — the failing-test log is the next read.
- Companion to `pick-screenshots` when investigating a failure visually + textually.

## What this skill does NOT do

- It does not sort by filename. Ever.
- It does not delete or move log files.
- It does not open logs itself — the listing is the deliverable; opening is a follow-up action.
- It does not parse semantic structure beyond PASS/FAIL — extracting "what step failed" / "what was the assertion" / "what was the traceback" is the
  user's read, not the skill's parse.
- It does not aggregate stats (count of PASS/FAIL) — that's `review-suite-stability` working from the JSON report, which is more reliable than parsing
  logs.
