---
name: pick-screenshots
description:
  'List the latest screenshots by modification time and tie each one to its run and test through the fresh logs. Use when asked for the latest
  screenshots, the captures of a recent failure, or to look at a passing test. Skip for comparing screenshots across runs
  (`analyse-screenshot-flakiness`) and for reports (`pick-reports`).'
---

# Pick recent screenshots — by mtime, never by filename

After a cycle run, screenshots accumulate in a directory the project's test code chose:

- **PASS shots** — one per `log_and_screenshot(...)` success → `PASS_<uuid>.png`.
- **FAIL bursts** — four shots per failed `act` (the `autoscreen_on_fail=True` burst on the `TestSuite` adapter) → `FAIL_<uuid>_1.png` …
  `FAIL_<uuid>_4.png`.

**The UUIDs are random.** They do not sort by recency. A naive `ls` listing returns the alphabetically-first N files, which is meaningless. **Always
sort by file modification time** when picking "the latest N" — `ls -t`, `find -newer`, or `os.path.getmtime` in Python. Anything else is wrong.

## Locate the screenshots dir

### Step 1 — Read the screenshot factory wiring

The path comes from the project's screenshot handler factory (typically `create_log_success_and_take_screenshot` or similar, in
`src/lib/ext/ocarina/adapters/<adapter>/logs.py`). Find where it's defined:

```bash
grep -rn "take_screenshot\|create_log_success_and_take_screenshot\|screenshot" src/lib --include="*.py"
# Plus the call sites that bind it:
grep -rn "log_and_screenshot\|autoscreen_on_fail" src --include="*.py"
```

Open the factory's definition; the destination directory is usually a `Path(...)` literal or a configurable parameter passed at bind time. Read the
actual value.

### Step 2 — Fall back to filesystem if the wiring doesn't make it obvious

```bash
# Look for any directory holding screenshot-shaped filenames
find . -maxdepth 3 -type d 2>/dev/null \
  | while read d; do
      [ -n "$(find "$d" -maxdepth 1 -name 'PASS_*.png' -o -name 'FAIL_*.png' 2>/dev/null | head -1)" ] && echo "$d"
    done
```

The hit (typically one) is the screenshots root. If empty, no run has produced shots yet — say so and stop.

## Inspect for fresh logs — the heap has no run boundaries

The screenshot directory is a **flat heap**. Every cycle run dumps `PASS_*` / `FAIL_*` shots straight into it; nothing in the directory marks where
one run ends and the next begins. mtime sorts the heap by recency, but recency is not run membership — the newest N files can straddle two runs, and a
shot's filename tells you nothing about which test or step produced it.

**The logs are what segment the heap.** Every screenshot is named in exactly one log line, so the script of `pick-logs` gives the shots of one run,
test by test, in the order of the journey:

```bash
python scripts/latest_run.py --root <suite> [--failed]          # in the pick-logs skill
python scripts/latest_run.py --root <suite> --shot <name>.png   # which run and which test
```

It reads `.screenshots/`, Ocarina's default folder. It also says how many shots of the heap belong to other runs.

- **The shot is in the latest run**: its test and its place in the journey are known.
- **It is in an earlier run**: mark the row **(earlier run)**.
- **No log names it**: mark it **(no log)**. A probe, a manual shot, or logs that were deleted.

Without any log (`--logger mute`, or logs deleted), fall back to the date of the files, and mark every row **(no log)**:

```bash
ls -t <screenshots-dir>/*.png | head -12
```

## Identify fail bursts

The four shots of a failure end with `_1` to `_4`, but **each has its own random id**: the names do not tell which four go together. The log does:
they are four lines in a row. Show them as one event, not as four findings.

## Surface — structured table

Use the template and the rules in `references/report-template.md`.

## Opening a shot

Reading an image is a separate motion (open the file with a tool that can display images). The skill produces the listing; the user (or a follow-up
action) opens the specific shots they care about.

A common follow-up pattern: a failure burst is four shots taken in ~milliseconds — the differences across the four are sometimes the diagnostic (a
toast appears in shot 2, gone by shot 4). Open all four when investigating one failure.

## Stop. The user decides what to open.

The skill picks and surfaces. Decisions about what to view come from the user.

## Examples

1. After a run with both passes and a failure
2. After a clean run (no failures)
3. Sorting trap — what NOT to do

See `references/examples.md`.

## When to run this skill

- The user asks: "show me the latest screenshots", "what did the fail burst look like?", "let me see the report visually", "what does test X's last
  shot show?"
- Right after a local cycle run, before reviewing.
- After a screenshot-rule change (e.g. screenshot-per-`drive_page` rollout) to eyeball the resulting report.
- When `review-suite-stability` surfaces a flake — the burst shots may show what was on screen.

## What this skill does NOT do

- It does not sort by filename. Ever.
- It does not delete or move shots. The screenshots dir is left as-is; cleanup is a separate motion (often handled by the workflow's
  `--dont-force-delete-tmp-dirs` and Ocarina cleanup).
- It does not open images by itself — the listing is the deliverable; opening is a follow-up tool call.
- It does not infer "this shot proves X" — it ties shots to log lines, the human reads the shots.
