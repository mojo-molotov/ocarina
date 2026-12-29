---
name: review-intent-collisions
description:
  'Find passing tests that depend on a current SUT bug and will break once it is fixed, with defensive rewrites; never edits. Use when asked to check
  that tests are future-proof, review collisions with gap tests, or prepare for a spec change. Skip for applying the spec change
  (`update-frd-and-tests`).'
---

# Review — intent collisions between gap tests and pass-everywhere tests

The principle. The suite ships two kinds of assertions on the same surface:

- **Assertive gap tests** — currently red by design. They encode a claim about how the SUT _should_ behave (reject past-date bookings, reject
  duplicates, render history by visit date, etc.). On the day the SUT enforces the rule, these tests flip from red to green. That transition is
  _desired_.
- **Pass-everywhere tests** — currently green. They exercise the happy path through the same surface. Their expected outcome must hold **before** the
  fix (when the SUT still has the gap) **and after** (when the SUT enforces the rule).

A collision happens when a pass-everywhere test's expected outcome silently depends on the SUT's _current_ buggy behaviour — the very behaviour the
gap test is documenting as wrong. When the SUT fixes the gap, the gap test goes green (correct), but the pass-everywhere test breaks (also correct,
_but reads as a regression_). The cause isn't a regression; it's a test that wasn't written defensively against the fix it was tacitly relying on.

This audit finds those.

The audit surfaces candidates. **It never rewrites a test.** A collision is sometimes intentional — a happy-path test that explicitly stress-tests the
current behaviour. The user decides per finding.

Default target: `src/tests/scenarios/` against the test-strategy doc §7 + the gap inventory. For a different repo, ask the user.

## The gap-test perimeter — the load-bearing dataset

For every assertive gap test, name its **perimeter** — the inputs / state the assertion fixes on the "rejected" side. A pass-everywhere test enters
the perimeter when it uses the same inputs / state. Sourced from the strategy doc each run, not hardcoded.

Read `references/gap-test-perimeter.md` before you start: it has the details.

## Procedure

### 1. Read the current gap list

```bash
sed -n '/^- \*\*Intentional gap fails/,/^- \*\*Expected/p' <path-to-test-strategy-doc>
sed -n '/^- \*\*Expected cross-browser/,/^- \*\*Under/p' <path-to-test-strategy-doc>
grep -nE "^### [A-Z]+-[A-Z]+-[0-9]+" <path-to-gap-inventory>
```

For each gap, write down its **perimeter** (one or two lines: what inputs / state put a test inside the gap's reach).

### 2. Walk every pass-everywhere test against every perimeter

Pass-everywhere tests are every scenario not in the gap list and not in the cross-browser reds. List them:

```bash
grep -rhoE 'name=("|f")[^"]+"' src/tests/scenarios/ | sort -u
```

For each pass-everywhere test, read it (or its dataset). For each gap perimeter, answer:

- **Does this test enter the perimeter?** Match by inputs (date sign, facility/date/programme tuples, history-order assumptions, BFcache reliance) or
  state (does it submit a second booking in the same session; does it strip `required`; does it rely on the browser's back-button restoring a page).
- **Does the expected outcome rely on the SUT's current behaviour?** Confirmation expected on a payload the post-fix SUT would reject = collision.
  History order asserted by submission position = collision when the fix lands.
- **Would the test still hold after the fix?** If yes, the test is robust. If no, it's collision-fragile — surface it.

### 3. Classify each finding

| Tier      | When                                                                                                                                                             |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **High**  | The test enters a gap perimeter AND its expected outcome relies on the inverse of the gap's assertion. Post-fix the test would break, looking like a regression. |
| **Maybe** | The test brushes the perimeter (e.g. uses one of the same inputs but the assertion path is on a different surface) — judgment call.                              |
| **Ok**    | The test is outside every perimeter, or the test enters a perimeter but is defensive (asserts in a way that survives the fix). Do not surface.                   |

### 4. Diagnose each High / Maybe candidate

For each candidate, name:

- The pass-everywhere test (path:line + name).
- The colliding gap (§ reference + perimeter line).
- The reliance — which specific input / state of the pass-everywhere test sits inside the perimeter.
- A concrete **defensive rewrite** — what input / assertion would make the test robust across the fix.

### 5. Report

Use the template and the rules in `references/report-template.md`.

### 6. Stop. The user decides.

Defensive rewrites are sometimes the right call; sometimes the collision _is_ the test (the test is intentionally probing how the SUT behaves on this
surface and will be retired or retired-and-reframed alongside the gap fix). Hand the report over.

## Examples

1. High (hypothetical, would surface if it existed)
2. Ok (current `book_and_verify_history.py`)
3. Ok (current `saturation_booking.py`)
4. Maybe (current `history_ordering.py`)

See `references/examples.md`.

## When to run this skill

- The user asks: "are the tests robust to a SUT fix?", "would the suite break if the SUT fixes §X.Y?", "audit collisions", "are the happy paths
  future-proof?".
- Before signing off on a release that documents a SUT fix imminent.
- After a new gap test is added (the new gap may collide with existing happy-paths).
- After a happy-path test is added in a gap-adjacent surface (the new test may sit inside an existing perimeter).
- Before invoking `update-frd-and-tests` to mark a gap as resolved — pre-check the happy-paths in the same perimeter.

## What this skill does NOT do

- It does not rewrite any test.
- It does not flip a gap test to green. (That's the `update-frd-and-tests` skill's territory, and only on confirmed resolution.)
- It does not invent gap perimeters that aren't documented. The perimeter table is read from the strategy doc and the gaps file; if a gap isn't listed
  there, it isn't audited here.
- It does not surface a test as "fragile" just because it touches the same surface as a gap. The reliance test is concrete: does the _expected
  outcome_ depend on the SUT's _current_ behaviour? If not — robust.
