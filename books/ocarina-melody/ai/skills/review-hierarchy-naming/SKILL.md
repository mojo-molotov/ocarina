---
name: review-hierarchy-naming
description:
  "Find campaigns, suites and tests that repeat their parent's name, and suggest clearer ones; never renames. Use when asked to audit names in the
  cycle tree, find redundant names, or clarify the hierarchy before a release. Skip for generating the strategy document (`write-test-strategy`)."
---

# Review — hierarchy naming (parent ⊃ same-name child)

The principle. Ocarina's hierarchy is `TestCycle → TestCampaign → TestSuite → Test`. Each level adds a discriminator the level above can't carry on
its own:

- A **campaign** groups _what feature / concern_ is exercised.
- A **suite** carves a campaign into _segments_ — happy paths vs failure modes vs baseline; per-browser; per-environment; per-shape of input.

When a suite carries the same name as its parent campaign — `Campaign("Authentication") ⊃ Suite("Authentication")` — the hierarchy collapses in the
reader's head. The level is there in the tree but tells you nothing the parent didn't already say. It's almost always a symptom of one of the two
shapes:

1. **Lazy single-segment campaign.** The campaign contains exactly one suite, and at authoring time the author had no second axis to name it on, so
   they reused the campaign's name. The fix is to **rename the suite for its actual scope** ("Happy paths", "Baseline", "Smoke prerequisites"). The
   hierarchy is strict in Ocarina (`Test → TestSuite → TestCampaign → TestCycle`) — you cannot collapse a level by moving tests directly into a
   campaign. If after the rename the discriminator still feels thin, that's a hint to revisit the suite's _composition_ (split it along a real axis,
   or reconsider whether this campaign should merge with an adjacent one), not to alter the levels.
2. **Mirror naming by reflex.** Multiple suites under the campaign and one of them inherits the campaign's bare name as a "default" / "main" /
   "catch-all" segment. The fix is to **name it for what it actually catches** (the discriminator the other siblings _don't_ have).

The audit finds those. **It never renames.** A rename touches the strategy doc's coverage tree (§6), the cycle file's imports, the suite factory's
`name=` literal, and any PR-description hierarchy slices that quote the old name — the user owns the propagation.

Default target: `src/tests/cycles/<cycle>.py` + `src/tests/campaigns/**/*.py` + `src/tests/suites/**/*.py` against the test-strategy doc §6. For a
different repo layout, ask the user.

## What counts as a collision

Three flavours, in order of how often they appear in practice:

| Flavour             | Shape                                                                                     | Example                                                          |
| ------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Exact match**     | Child's `name=` string is byte-equal to the parent's `name=`.                             | `Campaign(name="Authentication") ⊃ Suite(name="Authentication")` |
| **Near-match**      | Differs only by case, whitespace, plural, or a trivial suffix ("tests", "suite", "main"). | `Campaign(name="History") ⊃ Suite(name="History tests")`         |
| **Semantic mirror** | Different words, identical meaning — synonyms a reader wouldn't parse as a discriminator. | `Campaign(name="Authentication") ⊃ Suite(name="Login & logout")` |

Exact and near-match are mechanical — grep finds them. Semantic mirror needs a read of the strategy doc + a moment of judgement; surface as a softer
"consider" candidate rather than a hard finding.

The same shape applies one level down: a `TestSuite` containing a `Test` with the same name is the same antipattern. (Less common, because Ocarina
test names tend to be sentence-shaped; still worth surfacing if it appears.)

## What does NOT count

Read `references/what-does-not-count.md` before you start: it has the details.

## Procedure

### 1. Build the hierarchy map

```bash
python scripts/hierarchy.py --root <suite>   # in this skill
```

It prints the tree, with the place of each `name=`, then the exact and near repetitions. A line with `?` was not followed: open that file.

Walk imports from the cycle file inward. The cycle calls factories, not constructors (`CLAUDE.md` → _"The cycle file calls factories, not
constructors"_), so a literal-text grep for `TestCampaign(` and `TestSuite(` only finds the constructors inside the factory files.

Read `references/build-the-hierarchy-map.md` before this step: it has the details.

### 2. Pair each child with its parent and check

Read `references/pair-each-child-with-its-parent-and-check.md` before this step: it has the details.

### 3. For each flagged pair, propose a rename

Only one remedy applies within Ocarina's strict hierarchy: **rename**. The framework does not allow collapsing a level (no skipping `TestSuite` to
attach tests directly to a `TestCampaign`, no skipping `TestCampaign` to attach a suite directly to a `TestCycle`), so the four levels stay; what
shifts is the label on the colliding one.

Read `references/for-each-flagged-pair-propose-a-rename.md` before this step: it has the details.

### 4. Surface the report

Use the template and the rules in `references/report-template.md`.

### 5. Stop

The audit is the deliverable. Renames are the user's decision per finding because:

- The `name=` literal flows into run reports, DOCX titles, and PR-description hierarchy slices.
- A rename touches the strategy doc §6 simultaneously to stay consistent.
- One rename may invite a re-shape of the campaign (split the suite along a real axis, merge the campaign with an adjacent one) — that's a design
  call, outside this skill's scope.

Pair with `update-frd-and-tests` if the rename is part of a broader spec/structure change; with `pr-report` for the eventual hierarchy slice in the PR
description.

## Hard rules

- **Surface, don't rename.** No code edits. The user owns the propagation.
- **Read the strategy doc §6 every run.** It's the authoritative view of the cycle tree from the reader's perspective; the audit's job is to compare
  the code's `name=` literals to that view.
- **Don't propose names from category priors.** "Happy paths" / "Failure modes" / "Baseline" are suggestions because they map to the test-type
  taxonomy (`write-test-strategy` §3). If the suite's tests don't actually cluster into one of those, surface the mismatch rather than invent a
  plausible-sounding label.
- **Semantic-mirror findings are softer.** Surface them as "consider" — they need a read of the tests, not just the names, and false positives are
  more likely.
- **One pass at a time.** Don't bundle this audit with renames or with a strategy-doc rewrite. Surface, hand off, stop.

## Cross-references

Read `references/cross-references.md` before you start: it has the details.

## When to run this skill

See `references/when-to-run-this-skill.md`.

## What this skill does NOT do

- It does not rename. It surfaces candidates and proposes a rename.
- It does not propose collapsing levels. Ocarina's hierarchy is strict (`Test → TestSuite → TestCampaign → TestCycle`); the four levels are
  non-negotiable, and the only remedy this skill ever suggests is a label change. Splitting a suite along a real axis, or merging a campaign with an
  adjacent one, are design decisions the user owns — surface as a follow-up, never as the audit's recommendation.
- It does not audit test names (the bottom level) for content quality. That's `review-comment-drift` adjacent territory.
- It does not enforce a naming taxonomy across the codebase. Project taste varies; the audit surfaces collisions, not deviations from a fixed
  vocabulary.
- It does not run the suite. Pure static read.
