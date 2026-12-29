---
name: review-watcher-emissions
description:
  "Find what watchers reported in a run's logs, screenshots and report, even on passing tests: every emission is a negative signal. Use when asked
  about watcher output, stray screenshots or unexplained log lines in a run. Skip for reviewing callback code (`review-watcher-misuse`) or
  watcher-caused flakes (`analyse-watcher-flakiness`)."
---

# Review watcher emissions — the quiet negative signals

A reading skill complementary to `review-report`. That skill classifies the **explicit** incident axes (FAIL × {body, setup, teardown}, SKIP ×
{static, smoke-gate, setup-error, cycle-policy}). Watcher emissions sit _outside_ those axes — they don't fail the test, they don't skip it, and the
standard report headline doesn't surface them.

But they matter, because of the Ocarina convention:

> **A watcher only reports the undesirable. A watcher never informs of something positive.**

This is the discipline that gives watcher emissions their semantic weight. A `watcher.report("login form rendered correctly")` would be a misuse of
the primitive — that's an assertion's job. A watcher's `report()` always means _"I saw something the team should know about, in the negative"_: a
cookie banner intruded, a console error appeared, a session-refresh toast slid in, a deprecation warning rendered, the page changed height
unexpectedly. The fact that the test _still passed_ doesn't soften the signal; it just means the body wasn't structured to be affected by what the
watcher saw.

The skill walks a run's outputs hunting for those quiet emissions and re-classifies them as **deferred investigation items**.

## Where watcher emissions hide

1. Stray screenshot files in the burst
2. Log lines without a step ID
3. Report entries that aren't PASS / FAIL / SKIP
4. Cache-size or "things observed" counts at stop
5. The absence of expected emissions

Read `references/where-watcher-emissions-hide.md` before you start: it has the details.

## Procedure

### Step 1 — Inventory the watchers registered in this run

```bash
grep -rn "Watcher\[\|watchers=" src
```

For each watcher: name, callback, where attached. If the inventory is empty for the project, then this skill's output is also empty — surface that
explicitly: _"No watchers registered; no emissions possible."_

If watchers exist, list them; the inventory becomes the per-watcher lens for Steps 3–5.

### Step 2 — Pick the report + log + screenshot set

Per `pick-reports`, `pick-logs`, `pick-screenshots`: always mtime-sorted. Cross-reference run IDs across the three.

### Step 3 — Scan the screenshots for stray frames

Group screenshots by test (same approach as `analyse-screenshot-flakiness`). For each burst:

- Identify the failure-frame timestamps (correlate with the FAIL line in the log).
- Identify the step-frame timestamps (if per-step capture is on).
- **Any remaining frame** is a candidate watcher emission.

For each candidate, find the matching log line: same timestamp ±100ms, watcher-tagged source, `report()` content as the log message.

### Step 4 — Scan the log for watcher lines

Filter the log to watcher-sourced lines (use the watcher name tag from `analyse-watcher-flakiness`'s instrumentation if present, else heuristic
match). For each:

- Which watcher fired?
- On which test was it attached?
- What did the message say?
- Did it correspond to a screenshot (cross-reference back to Step 3)?

### Step 5 — Scan the report for non-status entries

Open the JSON / DOCX. For each test, look for `attachments`, `notes`, `watcher_reports`, or any field that isn't `status` / `name` / `duration`. The
exact field name depends on the report shape — read the schema once, then filter.

### Step 6 — Cross-check the expected vs observed firing pattern

For each known-fire watcher (one with a deterministic trigger):

- Were the expected emissions present? (Hits §1.)
- Were unexpected emissions present? (Real new findings.)
- Were emissions _absent_ when they should have appeared? (Hits §5 — possible silent watcher break; hand off to `analyse-watcher-flakiness`.)

### Step 7 — Surface the emissions list

Use the template and the rules in `references/report-template.md`.

### Step 8 — Stop. The user decides.

Each emission can resolve as:

- **File as gap** — recurring undesirable observed → the gap inventory entry via `update-frd-and-tests`.
- **Already explained** — emission matches an existing known-bug / environmental / browser entry → cross-reference, no new action.
- **Watcher-side concern** — emission looks like a watcher bug → `analyse-watcher-flakiness`.
- **DOM uncertainty** — interpretation unclear → `write-a-probe` for the moment in question.
- **Defer** — rare or low-impact; revisit if it recurs.

## Hard rules

- **Treat every watcher emission as a negative signal.** By Ocarina convention, watchers only report the undesirable. An emission is never "just
  noise".
- **Don't mistake an emission for a test failure.** The test may have PASSED; the emission is a _separate_ observation about the run's environment.
- **Don't mistake an emission for clutter in the screenshot folder.** A "stray" frame mtime-adjacent to a watcher log line is the watcher's
  contribution to the negative-signal record.
- **Absent expected emissions are also a signal.** A watcher that fires on a known trigger but didn't this run — verify whether the trigger really
  vanished or whether the watcher broke silently.
- **Always cross-reference log + screenshot + report entry.** A claimed emission with no log line is unverifiable.
- **Don't include attack-shape inputs in any follow-up probe.** Per `CLAUDE.md` → "Security testing is functional and static — never active".

## When to run this skill

- After every `review-report` pass — emissions are the axis that skill explicitly doesn't cover.
- When a screenshot folder has "more files than expected" for a run.
- When a watcher exists in the suite and the team wants to know what it has been silently catching.
- Before publishing a PR that touches watcher-instrumented scenarios — verify the watcher's emissions haven't changed shape unexpectedly.
- When the user says: "is anything weird in the report I should know about?" — the weird stuff is often the watcher emissions.

## What this skill does NOT do

- It does not audit the watcher's _correctness_ (whether it fires deterministically, whether the callback is racy). Use `analyse-watcher-flakiness`.
- It does not run multi-replay comparisons. Use `review-suite-stability`.
- It does not classify FAIL / SKIP incidents. Use `review-report`.
- It does not probe the DOM to confirm what the watcher saw. Use `write-a-probe` if the emission's interpretation is ambiguous.
- It does not file gap entries. Cross-references are recommended; entries are a follow-up via `update-frd-and-tests`.
- It does not modify any run artifact. Read-only.
