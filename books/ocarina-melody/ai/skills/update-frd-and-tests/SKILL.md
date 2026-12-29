---
name: update-frd-and-tests
description:
  "Update an item in the project's own FRD and carry it through POMs, scenarios, strategy and gap inventory, plan first; gap tests are never silently
  turned green. Use when a requirement, rule or element ID changes, or a gap is resolved. Skip for upstream specs (Jira, Confluence) and for only
  listing questions (`review-spec-gaps`)."
---

# Update a spec item and adapt the affected tests

A workflow skill for when the spec changes — either because the user is amending a requirement, or because the SUT's actual behaviour drifted from
what the spec asserts and the spec needs to catch up. The skill walks the change end-to-end: spec → empirical verification → affected artifacts →
proposed updates → review → apply → strategy/gaps reconciliation.

The discipline:

- **The FRD is the project-internal spec artifact.** The file lives _in this repository_ (typically Markdown, e.g. `CURA_FRD.md`); it is the suite's
  source of truth and the only thing this skill writes to. Upstream artifacts — a Confluence page, a Jira epic, an external OpenAPI registry, a PDF in
  SharePoint — are read-only sources for the internal FRD; they are **never** edited by this skill, and the user is responsible for updating them
  out-of-band through their own ownership channels. Update the internal FRD first, deliberately, with a one-sentence reason for the change.
- **Verify empirically before adapting any assertion.** Don't rewrite a test against the new claim until a probe / source read / live HTML confirms
  it.
- **Never silently flip a gap test to green.** If the spec change marks a gap as resolved, the corresponding intentional-fail test does **not**
  disappear — it stays as a regression guard, reframed from "intentional fail" to "passing test". The user signs off on this transition explicitly.
- **Authoring data needs review.** Every proposed change to a POM selector, connector, scenario assertion, or strategy entry is surfaced as a plan
  before any file is touched (per `CLAUDE.md` → "Datasets are authoring decisions").

Default targets: the FRD, the test-strategy doc, the gap inventory, `src/`. For a different repo, ask the user.

## Procedure

### Step 1 — State the change in one sentence

"REQ-AUTH-2 now requires the session cookie to be expired on logout, not just the server-side session destroyed (SUT fixed the corresponding gap in
deployment Y)." Or: "REQ-APPT-3 visit-date input ID renamed from `txt_visit_date` to `txt-visit-date`." Or: "The past-date booking gap is resolved —
the SUT now rejects past dates server-side."

The one-sentence form forces clarity. Bigger changes split into multiple invocations.

### Step 2 — Update the spec entry

Apply the change to the relevant section of **the project-internal FRD file in this repository** — the requirement definition, the known-bug entry,
the element ID in the form table, the business rule. Add a one-line revision note in the doc's revision history (if it has one — most should).

This is the project's copy of the spec moving. Apply it before touching tests. The tests adapt to the spec, not the other way around.

If the upstream source-of-truth (Confluence, Jira, an external OpenAPI registry, a PDF) also needs to change to stay coherent, **surface that as a
follow-up the user owns** — name the upstream artifact and what should change there, then stop. This skill does not write to upstream systems.

### Step 3 — Empirically verify the new claim

Per the `empiricism` skill: every load-bearing claim in the new spec entry must come from observation, not assumption. Pick a verification path:

- **SUT source read** — when the source is accessible (open source or you own it). Backend-stack dependent:
  `gh api repos/<org>/<repo>/contents/<file>.php` for a PHP backend; clone the repo for Node/Java/Go/Ruby; read the OpenAPI / GraphQL schema for a
  closed-source SUT.
- **Live HTML read** — a throwaway probe that captures `outerHTML` for the affected element/page.
- **Cookies / headers** — a `curl -v` probe for session lifecycle.
- **End-to-end probe** — drive the exact flow and observe.

Record the empirical answer in the spec entry itself (a line like "verified against the deployed app on YYYY-MM-DD: cookie expiry observed via
`driver.get_cookies()` post-logout"). The probe is throwaway; the _finding_ lives in the spec.

If verification fails or is indeterminate, stop. Don't propagate a claim you couldn't confirm.

### Step 4 — Find every artifact the change touches

Read `references/find-every-artifact-the-change-touches.md` before this step: it has the details.

### Step 5 — Special handling for gap resolution

Read `references/special-handling-for-gap-resolution.md` before this step: it has the details.

A finding that was **wrong**, not resolved, follows `references/retract-a-finding.md`: every document corrected in one commit.

### Step 6 — Propose the plan

Read `references/propose-the-plan.md` before this step: it has the details.

### Step 7 — Apply approved changes

Once the user signs off:

1. Apply FRD updates first.
2. Apply POM / connector / scenario updates.
3. Apply strategy doc and gap-inventory updates.
4. Run `ruff format && ruff check && mypy` — clean any fallout.
5. Run the affected scenarios on both browsers. The outcome should match the new expected category (the reframed gap test now passes; pass-everywhere
   tests still pass; etc.).

If `RISK_MATRIX.md` exists, a changed requirement or a resolved gap asks for a review of its risks: propose `assess-product-risks`, step 7.

Do not commit. Surface the diff to the user — they commit when ready (or invoke the `pr-report` skill).

### Step 8 — Stop

Do not iterate without the user. Do not "go on" to neighbouring changes the audit happens to spot. One spec change at a time.

## What this skill never does

- **It never writes to upstream spec systems.** Confluence pages, Jira tickets/epics, external OpenAPI registries, SharePoint PDFs — these are
  read-only here. The scope is the project-internal FRD artifact in this repository. If the upstream needs to change too, surface that as a follow-up
  the user owns and stop.
- It never flips an intentional-fail test to green without explicit resolution evidence and the full reframing pass (spec, gap inventory, strategy,
  test rename).
- It never deletes a test that was previously an intentional-fail gap test. They stay as regression guards, reframed.
- It never silently propagates a SUT-side change. The spec update is deliberate and visible.
- It never invents an empirical answer. If verification is indeterminate, the workflow stops.
- It never updates the strategy doc's pass/fail counts — there are none (per the "no totals" rule). It updates _categories_.

## When to run this skill

- The user announces a SUT spec change ("the SUT fixed past-date validation in deployment X", "the appointment form's date input was renamed").
- The user is amending the FRD by hand and wants the tests pulled along.
- A `review-suite-stability` audit surfaced a _surprise green_ on a gap test that, on investigation, is real (not environmental contention) — that's
  the entry point for resolving the gap.
- A gap-inventory entry needs to be marked resolved.

## What this skill does NOT do

- It does not invent spec content. The one-sentence statement of the change comes from the user.
- It does not write new tests for fresh requirements. Use `extend-coverage` to find adjacent gaps, then `empiricism` to author them.
- It does not run the full suite preemptively — affected scenarios only, on both browsers, after the user signs off on the plan.
- It does not commit or push. That's the `pr-report` skill + the user's call.
