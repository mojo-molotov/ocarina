---
name: refactor-fragmentation
description:
  'Propose extracting repeated scenario steps into `TestScenarioFragment`s, once the suite is large enough and the user has stated a DRY policy. Use
  when asked to extract fragments, audit repeated chains, or set up pre/post-test fragments. Skip for unused fragments (`review-dead-code`).'
---

# Refactor through fragmentation — only after the gates pass

A refactoring skill for Ocarina's `TestScenarioFragment` primitive (see `<gitignored>/ocarina/.../custom_types/oc_test.py`:
`type TestScenarioFragment[Driver] = Callable[[Driver, ILogger], TestChain]` and the `pre_test_scenarios_fragments` / `post_test_scenarios_fragments`
slots on tests). Fragments let a sub-chain (login, navigate-to-form, accept-banner, logout) be defined once and composed into many scenarios.

A fragment names its chain, then returns it: `chain = (drive_page(...),)` then `return chain`, never `return [drive_page(...)]` (see `CLAUDE.md` →
"Name the chain, then return it").

Fragmentation is _good when it earns its keep_ and _bad when it doesn't_. A four-test suite doesn't benefit from extracting a two-step login; a
forty-test suite where every test needs the same six-step setup absolutely does. The middle is judgment, and the judgment is the user's, not the
skill's.

So the skill has **two non-negotiable gates** before it surfaces any fragmentation proposals.

## The two gates

1. Gate 1 — Is the codebase large enough?
2. Gate 2 — What's the user's DRY policy?

Read `references/gates.md` before you start: it has the details.

## What counts as a fragmentation candidate

A repeated sub-sequence of test-chain steps appearing in ≥ N scenarios where:

- Same connector / POM operations.
- Same order.
- Equivalent inputs (constants, not just compatible values) — diverging inputs make the "same" looser.
- Pre-test (setup-shaped) or post-test (teardown-shaped) or inline-in-flow.

The Ocarina primitive supports:

- **Pre-test fragments** — `pre_test_scenarios_fragments` runs before the scenario's main chain.
- **Post-test fragments** — `post_test_scenarios_fragments` runs after.
- **Inline composition** — a fragment factory called from within a scenario, its returned chain spliced in.

The skill identifies which surface fits each candidate.

## Cross-cutting concerns to surface alongside candidates

Read `references/cross-cutting-concerns-to-surface-alongside-candidates.md` before you start: it has the details.

## Procedure

### Step 1 — Count the test files (Gate 1)

```bash
find src/tests/scenarios -name "*.py" \! -name "__init__.py" \! -path "*/datasets/*" | wc -l
```

If under the soft threshold (~6): surface the warning at the top of the audit. Don't bail entirely — proceed but make the verdict line acknowledge the
premature-fragmentation risk.

### Step 2 — Ask the user's DRY policy (Gate 2)

Unless already established in `CLAUDE.md` or the recent conversation. Present the four positions; capture the answer. The whole audit is shaped by
this choice.

### Step 3 — Map the chain shapes

For each scenario, read the chain (the `test_chain` / connector sequence). Capture the sequence as a normalised list of (connector / operation,
kwargs-shape). Don't capture full kwarg values — the shape is what matters for matching.

```bash
grep -rn "from.*connectors.*import\|drive_page\|match_page" src/tests/scenarios --include="*.py"
```

For component-level operations (logout via Sidebar, login via LoginPage), capture the operation name; the underlying selectors are POM-internal.

### Step 4 — Find repeated sub-sequences

Read `references/find-repeated-sub-sequences.md` before this step: it has the details.

### Step 5 — Classify each candidate

- **Pre-test fragment candidate** — repeats before the main chain.
- **Post-test fragment candidate** — repeats after.
- **Inline fragment candidate** — repeats mid-chain.
- **Cross-position candidate** — same sub-sequence appears in pre / post / inline depending on scenario; harder to fragment cleanly.

For each, identify the connectors / POMs involved and the file that should _own_ the fragment (commonly `src/lib/fragments/` or `src/tests/fragments/`
— surface the choice; don't unilaterally create a new directory).

### Step 6 — Surface the catalogue

Use the template and the rules in `references/report-template.md`.

### Step 7 — Stop. The user decides.

Each candidate resolves as:

- **Fragment** — the user (or a follow-up edit motion) extracts the sub-chain into a `TestScenarioFragment`, wires it into the scenarios via the
  appropriate slot.
- **Leave inline** — the user judges the readability cost beats the DRY benefit for this candidate.
- **Defer** — record for the next refactor pass.
- **Revisit policy** — the user changes their DRY stance; re-run the audit with the new policy.

## Hard rules

- **Gate 1 first.** Small codebases get the warning before any catalogue is produced. Premature fragmentation creates indirection without benefit.
- **Gate 2 always.** The DRY policy comes from the user, never from the skill. If unknown, _ask_ — do not produce a catalogue without it.
- **Don't propose creating new directories unilaterally.** A `src/lib/fragments/` directory is a project-shape decision. Surface as a suggestion; the
  user confirms.
- **Don't fragment when input divergence makes the "same" loose.** Two flows that _call the same connectors_ but with different inputs are not the
  same chain — extracting them into a single fragment risks coupling unrelated motions.
- **Smoke duplication is usually OK.** Smoke wants to be standalone; readability beats DRY for the gate that decides whether to run anything else.
- **A fragment is authoring data.** Per "Datasets are authoring decisions" — every proposed fragment is a candidate the user must sign off on, not a
  fix to apply.
- **Static review only.** The skill surfaces; the user applies.
- **Once the policy is set, stick to it across the audit.** Don't apply Strict criteria to half the candidates and Balanced to the other half.
- **Re-run after coverage growth.** A "premature" verdict today becomes "ready" after 10 more scenarios. The audit's recommendations expire fast.

## When to run this skill

- After a coverage push that added several scenarios — the surface area for repetition just grew.
- When a contributor notices the same setup steps in many tests and asks whether to extract.
- Before a release if the team wants the codebase tidy.
- When introducing a new fragment surface (first use of `pre_test_scenarios_fragments`) — establish the convention.
- After a `review-compartmentalisation-leaks` pass moved literals to constants — fragments are the next layer of DRY.

## What this skill does NOT do

- It does not extract fragments. Surfaces; user applies.
- It does not pick the DRY policy. Asks the user.
- It does not create directories or modules unilaterally. Suggests; user confirms.
- It does not propose fragmentation when input divergence is high — extracting heterogeneous flows into one fragment hurts more than it helps.
- It does not run the suite after recommending. Verifying the refactor didn't break anything is the user's motion.
- It does not modify Ocarina internals. Uses the public `TestScenarioFragment` surface.
- It does not include attack-shape literals in any fragment. Per `CLAUDE.md` → "Security testing is functional and static — never active".
