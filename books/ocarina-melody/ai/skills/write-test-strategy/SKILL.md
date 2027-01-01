---
name: write-test-strategy
description:
  'Generate or refresh the test-strategy document from the real suite: scope, coverage tables, cycle tree, pass/fail criteria, gaps, CI matrix. Use
  when asked to write, refresh or audit it, or after tests, suites or campaigns move. Skip for effort estimates (`plan-test-effort`) and for finding
  missing tests (`extend-coverage`).'
---

# Write the test-strategy document

A test-strategy doc is the legible map of a test suite: scope, types, what's covered (per feature), how the cycle is shaped, what passes and what
stays red. It exists so a reviewer who hasn't run the suite can predict its outcome shape, and so a contributor adding tests knows which type box
theirs falls into.

The shape is the canonical one — nine sections, generated from the wired suite. A worked instance is `CURA_TEST_STRATEGY.md` in
<https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>, produced empirically against that example; cite it as a
reference, but every project supplies its own facts.

**Generated, not invented.** Every row in §5 traces back to a real `create_*_test(...)`; every node in §6 comes from the wired cycle; every row in §8
comes from the FRD's known-bugs section + the project's gap inventory. No phantom tests, no aspirational coverage. If the suite doesn't exercise
something, the doc doesn't claim it does.

> **Adapter note.** This skill writes `create_selenium_test` throughout for concreteness, but it stands for **the suite's adapter test factory** —
> `create_selenium_test` on the Selenium adapter, `create_playwright_test` on the Playwright adapter. The `rg` patterns below match both. Use the name
> the suite actually uses.

**Surface, don't apply.** The skill produces the doc as a proposal; the user reviews and signs off before commit.

Default target: `TEST_STRATEGY.md` (or whatever filename the project picks — `<SUT>_TEST_STRATEGY.md` is the common shape) at the repo root. For a
different location, ask.

## What the doc contains

Nine sections, in this order. Numbering matters — readers cite by section.

Read `references/what-the-doc-contains.md` before you start: it has the details.

## The type taxonomy (§3)

Six types in the canonical shape. Project may refine names; keep the discriminating questions.

Read `references/type-taxonomy.md` before you start: it has the details.

## Canonical source layout

A mature Ocarina suite tends to converge on this shape. The grep commands below assume it; adapt paths if the project diverges.

Read `references/canonical-source-layout.md` before you start: it has the details.

## Procedure

### Step 0 — Pre-flight

Read `references/pre-flight.md` before this step: it has the details.

### Step 1 — §6 first (the cycle tree)

Build §6 before §5. The tree from `src/tests/cycles/<cycle>.py` is the **structural truth**; §5's per-feature tables are then ordered to match it.

Read `references/6-first.md` before this step: it has the details.

### Step 2 — §5 (coverage tables, per feature)

One table per feature, in the order the features appear in §6. Each row is **one `create_selenium_test(...)`** — including each data-driven case (the
`Sequence[Case]` expands to N rows in the doc).

Read `references/coverage-tables.md` before this step: it has the details.

### Step 3 — §1, §2 (scope, objectives)

Two paragraphs. Pull from the FRD's scope section and the project README. Ask the user for explicit out-of-scope items (performance, accessibility,
payment, etc.) — these usually aren't written down anywhere else.

Read `references/scope.md` before this step: it has the details.

### Step 4 — §3 (test types)

Render the taxonomy table above. For each type, add a sentence specific to the project — what `unhappy path` _looks like_ in this SUT (form
validation? redirect? error toast?), what the gap-test convention is (dedicated exception type? specific timeout?), what the exploratory pattern is.

Read `references/test-types.md` before this step: it has the details.

### Step 5 — §4 (interaction path coverage), only if dispatchers exist

Dispatchers are declared in POM `__init__` as `self._<verb>_dispatchers: dict[str, Effect] = {"<path_name>": lambda: ..., ...}` and consumed by
`submit_<verb>()` via `get_rng().choice(list(self._<verb>_dispatchers.values()))()`.

Read `references/interaction-path-coverage.md` before this step: it has the details.

### Step 6 — §7 (pass/fail criteria)

Categorical, not numeric. **Never** write a "N/M tests pass" total. `--workers N` clones single-test suites (the `[COPY N]` runs), so any raw count is
inflated, run-dependent, meaningless.

Read `references/pass-fail-criteria.md` before this step: it has the details.

### Step 7 — §8 (known gaps)

Join the FRD's known-bugs section with the project's gap inventory. Schema:

| Gap | Affected test | Expected exception | FRD ref |
| --- | ------------- | ------------------ | ------- |

Each gap row points at the failing test by exact `name=` string. Reviewers grep for the test name and find the gap; reviewers reading the test code
grep for the FRD ref and find the gap.

If a gap exists in the gap inventory but no failing test asserts it, flag for the user — the strategy doc shouldn't silently omit gaps the suite
doesn't yet cover.

### Step 8 — §9 (CI execution matrix)

Read the project's e2e CI workflow file:

```bash
yq '.jobs.*.strategy.matrix' .github/workflows/*e2e*.yml
```

Render as a table: Browser | Driver | Artifacts. Note `fail-fast: false` policy explicitly. Document the "**never collapse the matrix to a single
browser**" rule — browser-specific findings (BFcache restore, back-navigation, session-cookie handling) are precisely what the matrix exists to
surface.

### Step 9 — Review pass

Read `references/review-pass.md` before this step: it has the details.

### Step 10 — Surface the diff

Output the proposed doc (or diff against the existing one). For each section, name the source artifact it was generated from and any uncertain calls —
`assess-test-base` style of inventory, not authoritative claims.

User signs off. Then commit.

## Re-running this skill

The doc drifts the moment the suite changes. Re-run when:

- A test is added, removed, or renamed.
- A suite or campaign is renamed, split, merged, or moved between smoke/main.
- `mode=` changes on the cycle.
- A dispatcher is added or removed.
- A gap is resolved (the gap test is reframed by `update-frd-and-tests`, then this skill refreshes §5 + §8).
- A pairwise model or its rows change (`design-pairwise-datasets`), or the risk matrix changes (`assess-product-risks`).
- A new browser joins the CI matrix.
- An environmental flake is documented in the gap inventory.

A refresh need not rewrite the whole doc, but it **regenerates** each affected section from the suite. Never add a block under an old one: the
document ends up contradicting itself. The sections stay numbered 1 to 9, in order.

## Worked example

See `references/examples.md`.

## What this skill does NOT do

- **It does not invent coverage.** Every claim traces to source. If §5 lists a test, the test exists in `tests/scenarios/`. Aspirational rows belong
  in `BACKLOG.md`, not the strategy doc.
- **It does not write tests.** New coverage gaps surfaced during the walk go to `extend-coverage`; the strategy doc only catalogues what's there.
- **It does not flip gap tests.** A failing test that surprises with a pass (or vice versa) routes through `update-frd-and-tests` and `empiricism` —
  not through editing the row.
- **It does not produce numeric totals.** `--workers N` saturation makes counts meaningless; the doc is categorical.
- **It does not modify the cycle topology.** The cycle file is the structural truth; the doc reflects it, not the other way around. Restructuring
  suites/campaigns is a separate edit, then re-run this skill.
- **It does not commit.** The doc is surfaced for review; the user signs off before any file is written.
