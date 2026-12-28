---
name: assess-test-base
description:
  'Inventory everything tests can be grounded on: specs, existing tests, SUT artifacts, conventions, run history, external docs. Use when asked what
  we have to work from, to onboard a contributor, plan a test pass or survey release readiness. Skip for proposing missing tests (`extend-coverage`)
  or the strategy document (`write-test-strategy`).'
---

# Assess test base — inventory of everything new tests can ground on

A snapshot skill. Walks every source of information a test author can use to ground new tests, summarises what each one contains, and notes how it
feeds the authoring loop. The output is a structured catalog — not an audit; this skill flags what's _there_, not what's wrong.

Two by-products:

- **Onboarding artifact.** A new contributor reads it once and knows where to look for everything.
- **Coverage-planning input.** The author scanning for "what should we cover next?" (see `extend-coverage`) reads the catalog first to know what facts
  are already documented.

Default target: the project (the project root + `skills/` + the SUT's source if open-source). For a different project, ask the user.

## What goes in the inventory

Seven categories, in order. Each section names the artifact, summarises what's in it, and points at how it's used.

1. Specs
2. Existing test code
3. SUT artifacts
4. Project conventions
5. Constants and configs
6. Run history (the empirical layer)
7. External / user-facing resources

Read `references/inventory.md` before you start: it has the details.

## Procedure

### 1. Walk the seven categories in order

Inventory by directory listing, file read, and (for SUT-source / GA) external query.

```bash
# specs (filenames vary by project — common conventions: the FRD / spec/*.md / a Confluence page export / a PDF)
ls <path-to-FRD> <path-to-test-strategy-doc> <path-to-gap-inventory>

# test code surfaces
find src/pages -name "*.py" -not -name "__init__.py"
find src/lib/connectors/test_steps -name "*.py" -not -name "__init__.py"
find src/tests/scenarios -name "*.py" -not -name "__init__.py"
find src/tests/suites src/tests/campaigns src/tests/cycles -name "*.py" -not -name "__init__.py"

# constants
ls src/constants/*.py

# run history (latest only, by mtime)
ls -t <project-root>/.reports/json/*.json 2>/dev/null | head -3
ls -dt <project-root>/.reports/docx/*/ 2>/dev/null | head -3
ls -dt <project-root>/.ocarina_logs_* 2>/dev/null | head -3
```

For SUT artifacts: don't dump the GitHub source — note the repo URL and the `gh api` snippet. Don't open the live deployment in this skill; the
snapshot is what's _available_, not what's _currently rendered_.

### 2. Per artifact, capture (in one or two lines)

- Path / URL.
- What it contains (one short summary).
- How it feeds the authoring loop (one short sentence).

Do not paraphrase the artifact's contents at length — the catalog points; the reader opens.

### 3. Flag missing slots

For category 7 (external / user-facing), explicitly list which slots **don't exist for the project** rather than omitting them. "User manual: not
applicable (the SUT is a demo)" is information.

For any other category where a _normally-present_ artifact is absent — e.g. no the gap inventory (would be unusual here), no the FRD (would block test
authoring) — surface as a **structural gap**.

### 4. Surface — produce the catalog

Use the template and the rules in `references/report-template.md`.

### 5. Stop. The user reads.

The catalog is the deliverable. Decisions about what to read deeper, what to extend, what to author come from the user (and feed into
`extend-coverage`, `manage-backlog`, `empiricism`).

## When to run this skill

- The user asks: "what do we have?", "inventory the test base", "what can I work from?", "onboard me", "release-readiness survey".
- Before invoking `extend-coverage` — knowing what's _already_ a fact lets you find what's missing more efficiently.
- Before invoking `manage-backlog` Mode A (generate) — the catalog points at sources to scan for follow-ups.
- When onboarding a new contributor.
- When preparing a release-candidate review.

## What this skill does NOT do

- It does not audit or grade. Reading the test code looking for bugs is the `review-*` family's job; this skill catalogues _what's there_, not how
  good it is.
- It does not invent missing artifacts. If a user manual doesn't exist, the catalog says so; it does not write one.
- It does not deep-paraphrase artifacts. The catalog points; the reader opens.
- It does not list every per-file fact (every selector, every connector signature). The granularity is "what's in this file / directory / source";
  deeper reads are follow-up motions.
- It does not produce metrics or counts that don't matter — "N tests pass" is meaningless per the test-strategy doc convention ("don't track a
  total"). Per-category counts where they help (POM count, scenario count) are fine.
