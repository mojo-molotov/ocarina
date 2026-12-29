---
name: review-dead-code
description:
  'Find unused connectors, POMs, scenarios, tests, fragments and constants, then delete, incubate or keep each one as the user decides. Use when asked
  to audit dead code, prune the codebase or clean up before a release. Skip for misplaced literals (`review-compartmentalisation-leaks`).'
---

# Review dead code — surface unused code, then delete or incubate it

A review-with-applied-motion skill. The static read identifies every project-internal symbol nothing references; the applied half moves chosen
findings into `<source-root>/incubator/` (or deletes them) while keeping the dependency tree intact, the imports clean, and the lint / type-check loop
green.

The principle this skill enforces lives in `CLAUDE.md` → _"No dead connectors. A connector function must be used in at least one scenario; speculative
ones are caught in review."_ This skill generalises that rule across every kind of asset an Ocarina suite carries.

`incubator/` is not deletion. It is the project's _"in preparation, not yet wired"_ shelf — code that may earn its way back into the suite later but
doesn't justify a place in the live tree today. Putting code into `incubator/` is a way to say _"I'm not ready to throw this away, but it's not part
of the system right now"_ without leaving orphans inside `src/`.

The skill is reasonably aggressive about surfacing candidates and conservative about applying motions: every move and every delete is gated on
explicit user approval.

## Source-root resolution

Read `references/source-root-resolution.md` before you start: it has the details.

## Tooling resolution

Read `references/tooling-resolution.md` before you start: it has the details.

## The seven kinds of dead

For each kind: what the canonical home is, what "dead" looks like, how to spot it. The list is Ocarina-shaped but the detection generalises — a Django
view nobody routes, a React component nobody renders, a constant nothing imports all read the same way against this taxonomy.

1. Dead connector
2. Dead act / step helper
3. Dead POM
4. Dead scenario
5. Dead suite / campaign / cycle
6. Dead fragment
7. Dead constant / dataset / helper

Read `references/kinds-of-dead.md` before you start: it has the details.

## Procedure

### Step 1 — Resolve source root and tooling

Apply the resolution rules above. Surface both decisions in the audit header so the user can correct them before any motion is applied.

### Step 2 — Walk the seven kinds

Start with `suite_gardener.py` of the `audit-ai-setup` skill: its `DEAD_*` findings cover the page objects, connectors, fragments and driver helpers.
Scenarios, suites and constants are still to walk.

Read `references/walk-the-seven-kinds.md` before this step: it has the details.

### Step 3 — Surface the audit

Use the template and the rules in `references/report-template.md`.

### Step 4 — Ask, per finding, for the motion

Read `references/ask-per-finding-for-the-motion.md` before this step: it has the details.

### Step 5 — Apply each chosen motion

Read `references/apply-each-chosen-motion.md` before this step: it has the details.

### Step 6 — Summarise

Print one final report:

```markdown
## Dead-code review — applied motions

- Deleted: N files / M symbols.
- Incubated: N files / M symbols moved to `<source-root>/incubator/`.
- Kept (for review): N symbols.
- Quality loop after all motions: <PASS | FAIL — details>.
- Net delta: +A / −B lines, +C / −D files.
```

If anything failed mid-way, the report names exactly where and what the user needs to look at next.

## Hard rules

- **Static review precedes any motion.** The audit (Steps 1–3) always runs first and is shown to the user before a single edit. No fast-path.
- **Never apply a motion without explicit user approval for that finding.** Batch consent is fine if the user asks for it; silent batching is not.
- **Show the dependency tree before asking about an incubate motion.** Moving a symbol without surfacing what travels with it sets the user up for
  surprises.
- **Don't break the dependency tree.** If a symbol moves to `incubator/`, everything it pulls in either moves with it (when private to the move) or
  stays put and is imported back (when shared with live code). Never move a symbol and leave it referencing a path that no longer resolves.
- **Clean up orphan imports in the source file.** When a symbol leaves a shared file, the imports it pulled in stop being used. Remove them as part of
  the same motion; the file the symbol left behind must come out clean.
- **Respect the project's quality loop.** Whatever lint / format / type-check tools the project configures, run them after each motion. Failure stops
  the motion and surfaces to the user — no suppressions, no `# noqa`, no `# type: ignore` patched in to "make it pass".
- **`incubator/` is committed.** It's a visible part of the project, the opposite of `<gitignored>/`. The point is that contributors see what is
  brewing.
- **Don't grow the incubator into a graveyard.** If the user is incubating something they describe as _"I'll probably delete it later"_, push back —
  delete now is honest; incubate now is hoarding. The skill can name the question; the user decides.
- **Don't move tests into the incubator naively.** A test in `incubator/` is no longer collected by any cycle / campaign / suite. That's the point of
  moving it, but make sure the user understands the test stops running. Surface this explicitly when prompting on a dead test or scenario.
- **Don't auto-restore code from `incubator/`.** Resurrecting incubated code back into live `src/` is a separate, user-driven motion. This skill
  shelves; it does not unshelve.

## Cross-references

Read `references/cross-references.md` before you start: it has the details.

## When to run this skill

- Periodically as part of a hygiene pass — once a refactor settles, dead branches often remain.
- Before a release — clean trees ship better changelogs.
- After a feature is descoped or rerouted — symbols built for the old shape become candidates.
- After a long refactor with many in-flight pieces — the unfinished branches often leave half-wired connectors / POMs / fragments behind.
- Onboarding — a new contributor reads `src/` and trips on dead code; pruning it first lowers the cognitive cost.

You may also run it without prompting if a review reveals an obviously-unreferenced connector or POM — confirm with the user before starting the full
audit.

## What this skill does NOT do

- It does not delete or move anything without explicit per-finding (or per-batch) approval.
- It does not suppress lint / type-check failures to force a motion through. A failing quality loop after a motion stops the motion.
- It does not gitignore `incubator/`. Visibility is the point.
- It does not auto-restore incubated code back into the live tree.
- It does not run the test suite after a motion. The quality loop covers static correctness; behavioural verification is the user's motion (and on a
  cycle whose tests just lost a fragment / scenario, the right next step is `review-report` on the next run).
- It does not audit deprecated public APIs of the framework (Ocarina) — the framework's own dead code is out of scope; this skill is suite-local.
- It does not include cross-repo / multi-repo dead-code analysis. One source tree per run.
- It does not move test artifacts (DOCX, JSON, logs, screenshots) — those live under `<gitignored>/` and are managed by `pick-*`.
