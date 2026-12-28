---
name: analyse-screenshot-flakiness
description:
  'Compare screenshots of the same step across runs to spot intermittent overlays, then triage each one: `Watcher`, `match_page` branch, or known gap.
  Use when asked why screenshots differ between runs, or to triage visual flakes and stray banners or pop-ups. Skip for just listing screenshots
  (`pick-screenshots`).'
---

# Analyse screenshot flakiness — what's in the picture that shouldn't be?

A diagnostic skill. The screenshots from `<gitignored>/screenshots/` (mtime-sorted, per `pick-screenshots`) are the **only** record of what the page
_actually looked like_ at the moment of capture. Repeated runs of the same test produce N copies of the same captures, in principle identical. In
practice, intermittent overlays — cookie banners, session-refresh toasts, ad iframes, autoplay nags, third-party widget loaders — appear in some
frames and not others, and that visual delta _is_ the flake.

The skill is the bridge between **"the screenshots look different"** and **"here is the Ocarina adaptation that absorbs the difference
deterministically"**.

## The three adaptation paths (the triage)

For each anomaly the skill surfaces, the user picks one of three responses. The skill recommends; the user decides.

1. Path A — `Watcher` (non-blocking observability)
2. Path B — `match_page` branch (deterministic dismissal)
3. Path C — Transient run artifact (no adaptation; cross-reference)
4. The triage at a glance

Read `references/adaptation-paths.md` before you start: it has the details.

## Procedure

### Step 1 — Restate the question

"Test_appointment_booking has been intermittently failing at the submit step — pull the last 10 screenshot bursts and compare." Or "I noticed a banner
in some failure shots; is it consistent enough to handle?" Or "Audit all recent failure screenshots — are there overlays I missed?"

### Step 2 — Pick the screenshot set

Per `pick-screenshots`: **always mtime-sorted, never filename-sorted**. UUID suffixes are random.

```bash
ls -t <gitignored>/screenshots/ | head -<count>
```

For a "10 runs of the same test" comparison: pull the last 10 bursts of that test's step. For an "audit recent failure shots" pass: pull the last 50
shots across all tests, then group by test + step.

Capture the **log line** that produced each screenshot — the cross-reference is non-negotiable. Without it, you're staring at pictures with no
provenance.

### Step 3 — Group by (test, step, browser)

Build a small index:

```
test_appointment_booking / submit / chrome:
  - shot_2026-05-15T14-22-01-abc123.png  (run 1, log line 4421)
  - shot_2026-05-15T14-25-09-def456.png  (run 2, log line 4598)
  - shot_2026-05-15T14-28-14-ghi789.png  (run 3, log line 4773)
  - ...

test_appointment_booking / submit / firefox:
  - ...
```

Each group is the comparison unit. Don't cross-compare groups; chrome and firefox render differently, and a "missing banner in firefox" might just be
a different browser policy.

### Step 4 — Visually compare within each group

Read `references/visually-compare-within-each-group.md` before this step: it has the details.

### Step 5 — For each anomaly, recommend a path

Triage criteria, in order:

1. **Does the overlay block the next action the test takes?**
   - If yes → likely Path B (`match_page`). Confirm with: does it have a stable selector + dismiss button?
   - If no → Path A (`Watcher`) or Path C (artifact).
2. **Is the overlay a real DOM element you can capture HTML for?**
   - If yes → Path A or B (depending on blocking).
   - If no (it's a render artifact, a partial frame) → Path C.
3. **Does the team want to _know_ this overlay exists?**
   - If yes → Path A even if non-blocking (the watcher reports).
   - If no (e.g. a known cosmetic blip) → no adaptation; ignore.

### Step 6 — Surface the findings

Use the template and the rules in `references/report-template.md`.

### Step 7 — Stop. The user decides.

Each recommendation resolves as:

- **Path A applied** — author the watcher (the _user_ writes the scenario change; this skill doesn't), then run `analyse-watcher-flakiness` before
  merging.
- **Path B applied** — extend the scenario with a `match_page` branch + dismissal step. The skill _describes_ the branch shape; the user writes it.
- **Path C applied** — extend the gap inventory (via `update-frd-and-tests` or a direct edit) so the next reader doesn't re-investigate.
- **Defer** — interesting but rare; revisit if it recurs.

## Hard rules

- **Always mtime-sort screenshots, never filename-sort.** Per `pick-screenshots` — UUID suffixes are random.
- **Always group by (test, step, browser).** Cross-group comparisons confuse the analysis.
- **The mode is the baseline.** Don't anchor on the first shot; anchor on the majority.
- **Don't recommend an adaptation for a single anomalous frame.** One outlier across 10 runs might be a render artifact (Path C). A pattern across
  multiple runs is what justifies Path A or B.
- **Don't combine paths arbitrarily.** A given anomaly should resolve as exactly one of A / B / C. A watcher _and_ a match_page branch for the same
  overlay is usually a confused diagnosis.
- **Cite the log line for every shot.** Provenance is non-negotiable — without it, the comparison is unverifiable.
- **Don't suggest probing with attack-shape inputs.** Per `CLAUDE.md` → "Security testing is functional and static — never active". An iframe ad is a
  Path A candidate, not a security investigation.

## When to run this skill

- A test fails intermittently and the failure screenshots look subtly different across runs.
- After a SUT deployment — has anything new started appearing in screenshots?
- Before adding a `Watcher` or a `match_page` branch — confirm with empirical screenshot evidence that the overlay is real and recurrent.
- During a `review-suite-stability` pass that surfaces a SURPRISE RED on a previously-stable test — visual comparison often reveals an overlay landed
  in the test path.
- Onboarding — a screenshot tour of "what overlays we already handle" feeds back to the FRD.

## What this skill does NOT do

- It does not choose the experiment. `diagnose-flake-root-cause` usually does, from the flake's signature, and routes here.
- It does not write the watcher or the match*page branch. It \_describes* the adaptation; the user authors it.
- It does not pull screenshots blindly from a directory — it follows `pick-screenshots`'s rules (mtime sort, log cross-reference, group by test/step).
- It does not run probes. If an anomaly's DOM origin is unclear, the next motion is `write-a-probe` (capture `outerHTML` at the suspected moment), not
  more screenshot staring.
- It does not modify Ocarina's `Watcher` / `match_page` contracts. Audit those via `analyse-watcher-flakiness`.
- It does not update the gap inventory directly. Cross-references are _recommended_; the entry itself is a follow-up via `update-frd-and-tests`.
- It does not include attack-shape inputs in any sample. An overlay carrying suspicious content (e.g. a clickjacked iframe) is filed as a gap, not
  probed actively.
