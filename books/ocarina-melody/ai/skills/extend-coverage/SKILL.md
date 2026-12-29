---
name: extend-coverage
description:
  'Find test cases next to existing ones that are not covered yet, and propose them with rationale and priority; never writes the scenario. Use when
  asked for coverage gaps, missing or adjacent tests, or a coverage pass before a release. Skip for the strategy document (`write-test-strategy`) or
  an inventory (`assess-test-base`).'
---

# Extend coverage — find unexercised adjacent cases

Walks the strategy doc + the actual test inventory + the codebase to surface **adjacent** test cases that aren't covered. "Adjacent" means one of:

- **Same flow, different parameter** — an existing test uses input value X; siblings of X are unexercised.
- **Same operation, different page** — an existing test does operation Y on page A; page B (where Y is also possible) isn't tested.
- **Same page, different operation** — page A has tested operations Op1, Op2; Op3 (in scope per the strategy) is missing.
- **Dispatcher path uncovered by any test** — a random-dispatcher path exists in a POM but no test deterministically exercises it.
- **Documented gap with no intentional-fail test** — a known SUT defect in the gap inventory or FRD without an assertive test pinning it.
- **Edge value at an input boundary** — empty, very long, leading/trailing whitespace, mixed case, special characters; only where a real user could
  plausibly produce that value.

The output is a **candidate list**, never a written test. The user decides what to add and what to drop. The skill's job is visibility.

Default target: the project (the test-strategy doc + `src/`). For a different repo, ask the user.

## Adjacency dimensions (the load-bearing dataset)

Walk these in order; surface candidates per dimension.

1. Same flow, different parameter
2. Same operation, different page
3. Same page, different operation
4. Dispatcher path uncovered by any test
5. Documented gap with no intentional-fail test
6. Edge value at an input boundary

**Dimension 1, when combinations multiply.** With 3 or more interacting parameters and more than 12 valid combinations, stop listing cases by hand and
hand over to `design-pairwise-datasets`, with the existing rows as seeds so that the current tests keep their data. **Dimension 6, several invalid
fields**: the same skill puts one invalid value in each row, because the app would reject the first and never look at the second.

Read `references/adjacency-dimensions.md` before you start: it has the details.

**Dimension 5**: name the `KnownGapError` subclass that the new gap test would raise. It must not be in `transient_errors`.

## Procedure

### 1. Read the strategy and the test inventory

```bash
# strategy
cat the test-strategy doc

# inventory — what currently exists
find src/tests/scenarios -name "*.py" -not -name "__init__.py"
grep -rhoE 'name=("|f")[^"]+"' src/tests/scenarios/ | sort -u
```

For a more precise inventory, parse the AST: find the adapter's `create_*_test(name=…)` calls (`create_selenium_test` / `create_playwright_test`) and
pair them with their containing file/folder.

### 2. Walk the six dimensions above

For each dimension, build a list of candidates. For each candidate:

- Name the operation / parameter / page / dispatcher path / gap / edge value.
- Cite the existing test(s) it would be adjacent to (so the reviewer sees the relationship).
- Filter through the "would a real user produce this?" lens.
- Filter through the "this is not an injection payload" lens.
- Assign a starting priority — `priority: P2` (worth raising), `P3` (informational) — flagged as the audit's guess.

### 3. Surface candidates

Use the template and the rules in `references/report-template.md`.

### 4. Stop. The user decides.

Do not write any test. Do not edit the test-strategy doc. The user reviews candidates; accepted ones go to the backlog (`manage-backlog` skill) or are
picked up directly. Many candidates _should_ be dropped — the suite shouldn't grow until every parameter has every value tried. The skill's role is
making the unmade choices visible, not making them.

## Hard filters — what this skill does NOT surface

- **Anything resembling an active security attack** — injection strings, payloads, traversal probes, token tampering. See `CLAUDE.md` → "Security
  testing is functional and static — never active". Functional security tests (CSRF presence by reading rendered HTML, server-side validation by
  submitting through the real form) are fine; attack-shape inputs are not.
- **Cases a real user could not plausibly produce.** Synthetic noise; theoretical-only boundary values; ASCII art in a username field; gigabyte-sized
  inputs.
- **Cases the strategy doc explicitly scopes out** (typical "Out of scope" categories: performance, accessibility, payment, admin interface, email/SMS
  notifications, etc.).
- **the SUT's own backlog.** Recommendations in the FRD for the SUT team to harden (e.g. `Clear-Site-Data` on logout) are not our tests to add.

## When to run this skill

- The user asks: "find coverage gaps", "what's missing from the suite", "extend the tests", "hunt for adjacent cases", "is there anything we forgot?"
- Before a release-hardening pass.
- After a SUT spec change (the FRD updated, a new requirement, a new gap discovered).
- After adding a new POM or a new page — its operations are fresh adjacent surface.

## What this skill does NOT do

- It does not write tests, scenario files, or fragments.
- It does not edit the test-strategy doc or the FRD.
- It does not silently invent edge cases — every candidate carries the "real user could produce this" filter, and is flagged with a starting priority
  for the user to confirm.
- It does not propose security/attack-shape inputs.
