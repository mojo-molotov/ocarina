# Verdict

```

Print the findings. Do not edit any file.

### Step 5 — Stop. The user decides.

Each misuse can resolve as:

- **Fix the watcher** — apply the recommended rephrase / branch deletion / etc. The user (or a follow-up edit motion) writes the change.
- **Remove the watcher entirely** — if every `report()` call was misuse, the watcher has no remaining purpose.
- **Defer** — pre-existing misuse the team isn't ready to refactor; record it.

## Hard rules

- **Negative-only is the headline rule.** A callback that emits a positive observation is a misuse regardless of how well-engineered the rest of the
  callback is.
- **Absence of emission is the "all good" signal.** A correctly-written watcher reports *nothing* when everything is fine. The reader's downstream
  expectation depends on this.
- **Read the message string, not just the gate.** A negative gate with a neutral message (§3) is still a misuse — the downstream reader sees the
  message, not the condition.
- **Don't fix in place.** Static review surfaces; the user applies. A watcher rewrite changes runtime behaviour and is authoring data (per the
  "Datasets are authoring decisions" rule — same logic applies to observability instrumentation).
- **One misuse per finding.** A `report()` call that's §1 *and* §3 (positive message that's also informational) collapses to "delete or rewrite" —
  the headline is §1.

## When to run this skill

- A PR introduces a new watcher — vet the convention before merging.
- During a periodic codebase review — watchers can drift over time, especially if a callback is edited by someone unfamiliar with the convention.
- Before invoking `review-watcher-emissions` on a run — if the watchers themselves are non-compliant, the emissions reading is confused at the source.
- After a `review-suite-stability` audit flags an unexpected emission burst — the burst may be a §2 unconditional emission, not a real signal.
- Onboarding — the convention is non-obvious; a contributor's first watcher is a high-risk PR.

## What this skill does NOT do

- It does not edit any callback. Static review surfaces; the user applies.
- It does not audit the watcher's concurrency / reliability behaviour. Use `analyse-watcher-flakiness`.
- It does not read run-time emissions. Use `review-watcher-emissions`.
- It does not classify FAIL / SKIP incidents in a report. Use `review-report`.
- It does not write a new watcher. Authoring is a scenario-design step; this skill only audits.
- It does not include attack-shape suggestions in any rewrite. Per `CLAUDE.md` → "Security testing is functional and static — never active".
```
