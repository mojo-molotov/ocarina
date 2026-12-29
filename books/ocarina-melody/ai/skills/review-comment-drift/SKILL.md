---
name: review-comment-drift
description:
  'Find comments and docstrings that no longer match the code or the SUT, POMs first; never rewrites them silently. Use when asked to audit comments
  or documentation drift, or after a refactor or deployment change. Skip for ambiguities in the specs (`review-spec-gaps`).'
---

# Review — comment drift

Audits a Python source tree for **comments and docstrings that have drifted from the code or the SUT they describe**. The order is deliberate,
weakest-link first:

1. **POMs** — call-site and selector comments asserting things like _"the SUT does X"_, _"the deployed form has no CSRF"_, _"this Bootstrap 3 hook
   intercepts Enter"_. These rot the moment the SUT or the deployment changes. They're often _the only_ place that "why" is recorded; when wrong, they
   actively mislead.
2. **Scenario inline comments + dataset annotations** — call-site comments inside scenario files, and comments around dataset constants (`_FACILITY`,
   `_VISIT_DATES`, `booking_cases`). These rot when the dataset changes or when a connector signature evolves.
3. **Scenario top docstring** — the `Flow:` arrow chain, the `Pre-fragments:` / `Post-fragments:` lists, the one-paragraph summary. These are also
   **mechanically checkable** against the actual `drive_page` sequence and the adapter's `create_*_test` kwargs, so the audit can do them cheaply.

This skill surfaces findings. **It never silently rewrites a comment.** A stale comment is sometimes a signal that the _test or the POM_ is stale —
"fixing" the comment to match the code can paper over a real defect. The user decides per finding whether to update the comment, update the code, or
update both.

Default target: `src/`. For a different target, ask the user.

## What "drift" looks like

Read `references/what-drift-looks-like.md` before you start: it has the details.

## Procedure

Walk the three layers in order. Stop at each level long enough to surface findings; don't barrel through to the next level if the first is full of
drift.

### Layer 1 — POMs

```bash
find <target>/pages -name "*.py" -not -name "__init__.py"
```

For each POM file:

1. Read every `#` comment and method docstring.
2. Classify each:
   - **SUT claim** (asserts something about the SUT's runtime behaviour) — flag for empirical re-verification per the `empiricism` skill / CLAUDE.md
     "Verify SUT behaviour".
   - **Code-shape claim** (asserts something about _the codebase_'s shape — naming a file/method/selector, citing a line) — flag for mechanical
     re-verification (grep / line resolution).
   - **Rationale / why** — flag for re-verification against the gap inventory and recent PRs.

For SUT claims, pick the cheapest verification (PHP read → live HTML → probe). If the audit context is read-only, mark the finding _"not verified —
read-only audit; cite path-to-verification in report."_

### Layer 2 — scenario inline comments + datasets

```bash
find <target>/tests/scenarios -name "*.py" -not -name "__init__.py"
```

Per scenario file:

1. Walk inline `#` comments inside `_scenario_*` bodies and `drive_page(...)` blocks. Same classification as Layer 1.
2. Walk dataset annotations: the comments around `_FACILITY`, `_VISIT_DATES`, `booking_cases`, `logout_cases`, inline `LoginCase(...)` constructions
   in `failed_logins.py`. Cross-check the comment text against the actual values.
3. For data-driven datasets stored under `tests/scenarios/<feature>/datasets/`, walk those files specifically — they're often where stale "covers the
   X / Y / Z cases" comments live.

### Layer 3 — scenario top docstring (mechanically checkable)

Two checks, both mechanical, both cheap:

**3a. `Flow:` chain vs actual `drive_page` sequence.**

Parse the file with `ast.parse`. Walk the `_scenario_*` function body. For each `drive_page(...)` call (the args list, in order), record the
connectors of every `act(...)` chain inside. The result is the actual flow as a list of (pom, connector) pairs in execution order.

Compare against the docstring's `Flow:` arrow chain. If the docstring says `open page → fill form → submit → verify confirmation`, but the actual flow
is `open page → fill form → submit → open history → verify history`, that's drift.

A tolerant comparison is fine — the docstring uses prose ("submit"), the code calls `submit_appointment`; loose match on the verb is OK. The flag
fires when the _shape_ changes: an act added or removed, the order swapped, a verify renamed to something semantically different.

**3b. `Pre-fragments:` / `Post-fragments:` lists vs kwargs.**

Parse the adapter's `create_*_test(...)` calls (`create_selenium_test` / `create_playwright_test`; one or more in a single file for data-driven). For
each, extract `pre_test_scenarios_fragments=[…]` and `post_test_scenarios_fragments=[…]`. Cross-check against the docstring's `Pre-fragments:` /
`Post-fragments:` lines.

Note: the docstring should say `(none)` rather than omit a section — _that_ convention is documented in CLAUDE.md's "Scenario file structure" rule. If
the docstring omits a section, flag it too.

### Layer 4 (optional) — the gap inventory and the FRD

If the user wants to extend the audit:

- Each the gap inventory entry citing a file / line / function — verify the reference still resolves (the renamed-file trap).
- Each the gap inventory entry whose "resolution" cites a code change — verify the cited code is still present (e.g. §A-ENV-2 cites
  `create_drivers_pool.py` disabling the password manager; verify those options are still set).

## Classify each finding

Read `references/classify-each-finding.md` before you start: it has the details.

## Report

Use the template and the rules in `references/report-template.md`.

## Stop. The user decides.

Each finding has at least two possible fixes:

- Update the comment to match current reality.
- Update the code (or the test) because the comment was _correct_ and the code drifted.

Either is sometimes right. The audit's job is to surface the contradiction, not to choose.

## Examples

1. High — POM SUT claim drift
2. High — `Flow:` mismatch
3. Maybe — rationale drift

See `references/examples.md`.

## Hard filters — what this skill does NOT surface

- **Comments inside `__pycache__/` or generated files** — not maintained by hand.
- **`# noqa: <rule>` suppressions** — those are lint comments, not documentation; the `review-type-ignore` skill (and analogous future audits for ruff
  suppressions) handles them.
- **`TODO` / `FIXME` / `XXX` / `HACK` markers** — those are explicit tracking comments, handled by the `manage-backlog` skill's TODO scan.
- **Comments inside throwaway probes** in `<gitignored>/` — by definition not maintained.

## When to run this skill

- The user asks: "audit comments", "are comments still accurate", "vet doc-drift", "review docstrings", "is this docstring still right?"
- After a refactor that touched POMs or scenario shapes (the most fertile soil for `Flow:` and `Pre-fragments:` drift).
- After the SUT's deployment changes or after a gap-inventory entry is added / resolved.
- Before a release-hardening pass.

## What this skill does NOT do

- It does not rewrite any comment or docstring.
- It does not run a full SUT verification — it surfaces _candidates_ for verification and points at the cheapest tool (per the `empiricism` skill).
- It does not chase typos in code (variable names, identifier casing) — only the documentation/comment layer.
- It does not flag missing comments. The discipline of "when to write a comment" is in `CLAUDE.md`; missing comments are a separate concern, not
  drift.
