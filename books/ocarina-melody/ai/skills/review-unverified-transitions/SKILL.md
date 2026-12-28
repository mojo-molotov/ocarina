---
name: review-unverified-transitions
description:
  'Find `drive_page` blocks that change page without verifying where they landed. Use when asked to review scenarios or `drive_page` discipline, and
  after writing or changing a scenario. Skip for how a form is submitted (`review-submit-dispatchers`).'
---

# Review — transitions without verify

Audits Ocarina scenario files (`src/tests/scenarios/**/*.py`) for `drive_page` blocks that move to a different page — by opening it, by submitting a
form, by clicking a sidebar link, by logging out, by navigating back/forward — without then verifying the resulting page.

The rule: **open + verify, always.** Either two acts in the same `drive_page`:

```python
drive_page(
    act(on_history, open_history_page).failure(...).success(...),
    act(on_history, verify_history_page).failure(...).success(...),
),
```

or split across two `drive_page`s when the verification target is a different POM:

```python
drive_page(
    act(on_sidebar, logout_session).failure(...).success(...),
),
drive_page(
    act(on_home, verify_homepage).failure(...).success(...),
    ...
),
```

or — equivalently — both folded into the connector itself (none of the current connectors do this; if one does, treat it as covered).

A transition without a verify is **blind**: the next step runs in an unconfirmed state, and a regression upstream surfaces as a confusing downstream
timeout instead of a clear "we never reached the page".

Default target: `src/tests/scenarios/`. For a different target, ask the user.

The audit surfaces violations only. **It never edits scenario files.** Hand the report over and let the user decide whether to fix in this PR or
follow up.

## Transition vocabulary (the load-bearing dataset)

Read `references/transition-vocabulary.md` before you start: it has the details.

## Component-`drive_page` transitions — same rule, named explicitly

A `drive_page` may wrap a _component_ interaction rather than a page interaction (driving the `Sidebar`, toggling a widget). The screenshot rule in
`CLAUDE.md` has a dedicated exception for the component case; **the unverified-transition rule has no such exception**. If the component interaction
causes the browser to change page — logout, sidebar nav, any future widget that triggers a navigation — the destination must still be verified.

Read `references/component-drive-page-transitions.md` before you start: it has the details.

## What is NOT a transitioning action (do not flag)

These stay on the same page and don't need a downstream verify just for transition's sake:

- `fill_appointment`, `fill_appointment_without_date`, `enter_username`, `enter_password`, `enter_comment`, `enter_visit_date`
- `press_enter_on_visit_date` (purpose is to NOT transition — verified by the next drive_page's `verify_booking_not_confirmed`)
- `bypass_visit_date_validation` (DOM manipulation, no navigation)
- `check_readmission`, `select_facility`, `select_program` (form fill)

A `drive_page` whose terminal act is one of these is not in scope.

## Procedure

### 1. Locate scenarios in the target

```bash
find <target> -name "*.py" -not -name "__init__.py"
```

For a diff/branch audit, restrict:

```bash
git diff --name-only main..HEAD -- 'src/tests/scenarios/**.py'
```

### 2. Per scenario file, find every `drive_page(...)` block

A `drive_page` is a multi-line call. The terminal act of the block is the **last** `act(...)` chain before the closing `)`. Read the block; identify
the last `act(<pom>, <connector>)`.

For precision over many files, walk the AST (`ast.parse` → find `ast.Call` nodes whose `func.id == "drive_page"`, then iterate the `args` to get the
chained `act(...)` calls; the last one's second argument is the terminal connector).

### 3. Classify each `drive_page`

| Tier          | When                                                                                                                                                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Violation** | Terminal act is a **transitioning action** (from the table above) AND neither (a) the same `drive_page` includes a `verify_*` act on the destination POM, nor (b) the immediately next `drive_page` _starts_ with a `verify_*` act on the destination POM. |
| **Maybe**     | Terminal act is transitioning, _some_ verify follows in the next `drive_page` but on a different POM than the destination (e.g. logout lands on home but the next dp starts on history). Surface as a judgment call.                                       |
| **Ok**        | Either non-transitioning terminal act, or a `verify_*` of the right POM follows as required. Do not surface.                                                                                                                                               |

### 4. Diagnose each Violation / Maybe

For each, name:

- The transitioning action.
- Where it lands (per the dataset table).
- What verify is missing (or is mismatched in the Maybe case).
- The proposed fix — concrete, not hand-wavy. Either add an `act(<destination_pom>, verify_<destination>)` to the same `drive_page` (when destination
  POM is in scope) or insert a `drive_page` with the verify before the next step.

### 5. Report

Use the template and the rules in `references/report-template.md`.

### 6. Stop. The user decides.

Do not edit. Do not propose a sweeping fix commit. A Maybe might be deliberate (a scenario probing exactly that no verify is needed because the next
step's verification is sufficient). The audit's job is visibility.

## Examples

1. Violation (would surface as **Violation**)
2. Ok (do **not** surface)
3. Ok across two drive_pages (do **not** surface)
4. Maybe (would surface as **Maybe**)

See `references/examples.md`.

## When to run this skill

- The user asks: "review the scenarios", "audit `drive_page` discipline", "find unverified transitions", "is this scenario well-formed?"
- A PR adds or modifies a scenario file.
- A refactor touches a connector that transitions (`logout`, `submit_appointment`, anything on `Sidebar`).
- A release-hardening pass.

You may run it without prompting if a diff you're already reviewing modifies scenarios.

## What this skill does NOT do

- It does not edit scenario files.
- It does not flag drive_pages whose terminal act is non-transitioning (form-fill, DOM manipulation, key-press).
- It does not enforce screenshot rules, log-message rules, or other scenario conventions — those belong to other audits and to the conventions in
  `CLAUDE.md`.
