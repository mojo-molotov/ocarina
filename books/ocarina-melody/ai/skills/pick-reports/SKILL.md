---
name: pick-reports
description:
  'Find the latest Ocarina reports (DOCX proofs, JSON results), sorted by modification time, never by name. Use when asked for the latest report or
  proof, the JSON results, or pass/fail per test. Skip for classifying the failures (`review-report`), logs (`pick-logs`) and screenshots
  (`pick-screenshots`).'
---

# Pick reports — by mtime, never by filename

Same rule as `pick-screenshots` and `pick-logs`. The report directories aren't fixed — they're configured in the project's `main.py` (or whichever
file calls `bootstrap(...)` / `_run_plugins(...)`), via `generate_docx_proof(output_root=...)` and `generate_json_results(output_dir=...)`. **Read the
config before guessing the path.**

## Locate the configured report paths

### Step 1 — Read the bootstrap call

```bash
# Find the entrypoint that wires generate_docx_proof / generate_json_results
grep -rn "generate_docx_proof\|generate_json_results" src --include="*.py"
```

Open that file. Look for the `output_root=` (DOCX) and `output_dir=` (JSON) arguments. They are typically `Path(".reports") / "docx"` and
`Path(".reports") / "json"` — but **never assume**. Read the real values from the file.

### Step 2 — Fall back to filesystem if config is opaque

If the bootstrap wiring uses a helper that hides the path, or the project doesn't expose it cleanly:

```bash
find . -type d -name "docx" -path "*/.reports/*" 2>/dev/null | head -3
find . -type d -name "json" -path "*/.reports/*" 2>/dev/null | head -3
# Or more broadly:
find . -type d -name ".reports" 2>/dev/null | head -3
```

The first match (mtime-sorted) is your starting point.

### Step 3 — Common shape (when the project uses Ocarina's defaults)

Once the paths are known, the structure inside is conventional:

```
<configured-reports-root>/
  docx/
    <run-id>/                       # one dir per run; <run-id> is a random suffix
      <Campaign>/
        <Suite>/
          <Test name>.docx          # one DOCX per test, embeds the screenshot sequence
  json/
    <uuid>.json                     # one file per run; machine-readable nested results
```

The `<run-id>` and `<uuid>` are random. **Picking by sort order over the names returns the wrong run.** Always sort by mtime — `ls -dt`, `ls -t`, or
`os.path.getmtime`.

## Pick the latest run

With `--logger file` or `terminal+file`, each report plugin writes its output path in the logs of its run. The script of `pick-logs` reads it, so the
reports, the logs and the screenshots are surely from the same run:

```bash
python scripts/latest_run.py --root <suite>   # in the pick-logs skill: the "Report:" lines
```

"Report: none is named in the logs"? Then use the dates of the files, as below.

Substitute the path you resolved in steps 1–2 above for `<reports-root>` below.

### DOCX side

```bash
latest_docx_run=$(ls -dt <reports-root>/docx/*/ 2>/dev/null | head -1)
echo "$latest_docx_run"
```

### JSON side

```bash
latest_json=$(ls -t <reports-root>/json/*.json 2>/dev/null | head -1)
echo "$latest_json"
```

If nothing matches, no run has produced reports yet — say so and stop.

### When the user wants multiple recent runs

For comparing two consecutive runs (e.g. before / after a refactor, or stability across replays):

```bash
ls -dt <reports-root>/docx/*/ 2>/dev/null | head -3
ls -t  <reports-root>/json/*.json 2>/dev/null | head -3
```

## DOCX listing — per-test files under the latest run

```bash
find "$latest_docx_run" -name "*.docx" -type f -printf '%T@ %p\n' 2>/dev/null | sort -rn | head -<N>
# macOS:
find "$latest_docx_run" -name "*.docx" -type f -exec stat -f '%m %N' {} + | sort -rn | head -<N>
```

Default `N = 20` — usually enough to surface every test in a run; override on request.

## JSON contents — parse pass/fail

The JSON is nested by `<Campaign>/<Suite>/<Test name>`, with each leaf entry shaped like
`[{"status": "success" | "fail", "error": "..."}, <n>, "<test name>"]`.

Quick per-test PASS/FAIL extraction:

```bash
./.venv/bin/python -c "
import json, collections
d = json.load(open('$latest_json'))
c = collections.Counter()
fails = []
def walk(o):
    for k, v in o.items():
        if isinstance(v, dict): walk(v)
        elif isinstance(v, list) and v and isinstance(v[0], dict):
            s = v[0].get('status', '?')
            c[s] += 1
            if s != 'success':
                fails.append(k)
walk(d)
print('counts:', dict(c))
for n in sorted(set(fails)):
    print('FAIL', n)
"
```

This is the same parse `review-suite-stability` uses; it's reliable and project-tested.

## Surface — structured tables

Use the template and the rules in `references/report-template.md`.

## Opening a DOCX or reading the JSON

Reading the JSON is a separate motion (open the path). Opening a DOCX is the user's call — an agent can extract its text but the _visual_ journey is
what makes the DOCX valuable, and that's local-app territory.

The standard motion: pick the right DOCX (one row from the per-test listing), then have the user open it with their viewer; or pick the JSON, parse it
with the snippet above, hand off to `review-suite-stability` for stability analysis across replays.

## Stop. The user decides.

Like the other two `pick-*` skills, this is navigation only — surface the locations and the per-test breakdown, the user reads/opens what they need.

## Examples

1. Right after a run
2. Eyeballing a report after a screenshot-rule change
3. Comparing two runs (e.g. before / after a fix)
4. Sorting trap — what NOT to do

See `references/examples.md`.

## When to run this skill

- The user asks: "show me the latest report", "where's the DOCX", "give me the JSON results", "what passed / failed in the latest run?"
- After a local cycle run.
- After a screenshot-rule change — eyeball the resulting DOCX to confirm the report replays the journey (the BL-002 follow-up in the project's
  backlog).
- Companion to `review-suite-stability` (which consumes JSON across replays).
- Companion to `pick-screenshots` / `pick-logs` when investigating one specific test (DOCX = visual; logs = chronology; shots = raw frames).

## What this skill does NOT do

- It does not sort by filename. Ever.
- It does not delete or move reports.
- It does not open a DOCX itself — local-app territory.
- It does not aggregate or grade — `review-suite-stability` is the analysis layer; this is the navigation layer.
- It does not lead with totals. The JSON parse summary is grouped by status; counts are _informational, not load-bearing_ (see the test-strategy doc
  the "do not track a total" rule).
