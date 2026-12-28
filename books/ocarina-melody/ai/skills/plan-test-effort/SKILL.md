---
name: plan-test-effort
description:
  'Draft a first-pass test-effort plan: criticality per requirement, a light risk register, S/M/L weights and open questions. Use when asked to scope
  or budget testing on a project, or to decide what to test first. Skip for documenting what the suite already covers (`write-test-strategy`).'
---

# Plan the test effort — first-pass, naïve baseline

A test-effort plan is the legible map of _where the testing investment goes_ — which requirements warrant the most attention, which risks dominate the
picture, which features get the budget. This skill produces the **first cut**: the basics, the foundational questions, the shape a team needs before
any deeper method (risk-based testing per ISO 31000, FMEA, quality-model weighting per ISO 25010, historical-defect-rate modelling, capacity planning)
is worth applying.

Why a naïve baseline first: deeper methods need real inputs — defect history, stakeholder workshops, capacity numbers, a calibrated risk taxonomy.
None of those exist on day one. A first-cut effort plan, honestly labelled as such, lets the team start somewhere and gives the deeper passes a target
to refine.

**Surface, don't apply.** The skill produces the doc as a proposal; the user reviews and signs off before commit.

**Generated from the SUT and the FRD, not invented.** Every criticality grade, every risk row, every effort weight names a requirement or feature that
actually exists in the FRD or in the deployed SUT. No category priors about "what an app of this kind should have" — if the SUT doesn't have the
surface, it doesn't appear in this plan. (Same discipline as `write-test-strategy` §1 Scope: invented surfaces are noise.)

**The next step is `assess-product-risks`**, as soon as stakeholders can give their view: it replaces the register below with a risk matrix.

Default target: `TEST_EFFORT.md` at the repo root. For a different location, ask.

## What the doc contains

Five sections. Numbering matters — readers cite by section.

Read `references/what-the-doc-contains.md` before you start: it has the details.

## The criticality scale (§2)

Three grades. Anchor each in **business impact on the SUT as it exists today**, never on a category prior.

Read `references/criticality-scale.md` before you start: it has the details.

## The risk register (§3)

Lightweight, on purpose. Three buckets per axis. The full FMEA / risk-priority-number / Monte-Carlo workup is the deeper pass.

Read `references/risk-register.md` before you start: it has the details.

## The effort weight (§4)

Three weights: **S** (small — one or two scenarios), **M** (medium — a feature campaign, several scenarios + at least one gap test), **L** (large — a
campaign that needs its own POM family, dispatcher discipline, or a coordination layer per `understand-sut-constraints`).

Read `references/effort-weight.md` before you start: it has the details.

## Procedure

### Step 0 — Pre-flight

Read `references/pre-flight.md` before this step: it has the details.

### Step 1 — §2 (requirements & criticality)

Read `references/requirements-criticality.md` before this step: it has the details.

### Step 2 — §3 (risk register)

Read `references/risk-register-step.md` before this step: it has the details.

### Step 3 — §4 (first-cut effort allocation)

Per feature / area:

- Apply the default mapping (Critical+High → L, Major+Medium → M, Minor+Low → S).
- Note mismatches and override deliberately.
- One-line rationale citing the §2 / §3 row(s) that drove the weight.

Sanity-check the total shape: a plan where everything is L is dishonest about the budget; one where everything is S underestimates the SUT. Expect a
mix.

### Step 4 — §5 (open questions for the deeper pass)

Read `references/open-questions-for-the-deeper-pass.md` before this step: it has the details.

### Step 5 — §1 (frame)

Write the framing paragraph last, once §2–§5 are stable. Spell out:

- This is a first cut. It will be wrong in detail. It is right in shape.
- The inputs the deeper pass would need (gathered from §5).
- The skill it was produced by; the date.

### Step 6 — Surface the plan

Use the template and the rules in `references/report-template.md`.

## Re-running this skill

Re-run when:

- The FRD changes (new requirements, removed requirements, reworded acceptance criteria).
- A release cycle completes and defect data is now available — §3 likelihood can be re-graded against reality (and the verdict probably shifts).
- The deeper pass (ISO 25010 weighting, FMEA, capacity modelling) is being prepared and wants the latest naïve baseline as input.
- A new feature lands in the SUT.
- A new gap is filed in the gap inventory that changes a §3 row from low to medium or higher.

Don't re-run as routine maintenance; the plan is a snapshot. The deeper pass replaces it; the naïve baseline does not need monthly polish.

## Hard rules

- **First-cut, labelled as such.** Every surfaced plan opens with the "naïve baseline" framing in §1. The skill never produces a document that looks
  like a final calibration.
- **No category priors.** Same discipline as `write-test-strategy` §1: only enumerate surfaces, requirements, and risks that exist in the FRD or the
  SUT. Don't list "payment" because "an app of this kind usually has payment"; don't grade a non-existent feature; don't risk-rate an absent surface.
  If the SUT doesn't have it, it's not on the plan.
- **Three buckets, not five.** Both §2 (critical / major / minor) and §3 (low / medium / high) use three buckets each. Five-bucket scales feel precise
  and aren't — they invite hedging at the middle. Three forces a choice.
- **Distribution check.** If §2 has more than ~30% critical or §3 has more than ~20% high-high, re-read the discriminator. The whole point of the
  grading is to make the top of the list short.
- **One-line rationale on every row.** §2 needs a business-impact line; §3 needs a concern line; §4 needs a "why this weight" line. A row with no
  rationale is one a future reader can't audit — and so a row that quietly drifts.
- **Generated from the spec and the SUT.** Open the FRD, open the deployed app, read the gap inventory. Don't grade from memory; quote IDs and link to
  the source artifacts.
- **Surface, don't apply.** This skill writes a proposal; the user signs off before commit. Never auto-write `TEST_EFFORT.md`.
- **Per `CLAUDE.md`: security testing is functional and static — never active.** Risk rows about security stay on the comprehension side; no proposed
  active probes.

## Cross-references

Read `references/cross-references.md` before you start: it has the details.

## When to run this skill

See `references/when-to-run-this-skill.md`.

## What this skill does NOT do

- It is not a calibrated risk assessment. ISO 31000 / FMEA / risk-priority-number scoring is the deeper pass; this skill is the rough sketch that asks
  whether the deeper pass is worth doing yet.
- It does not produce a calendar / Gantt / staffing plan. Effort weights (S / M / L) are relative, not absolute hours.
- It does not weight by quality-model sub-characteristic (ISO 25010 — functional suitability vs reliability vs usability vs portability vs ...). That
  refinement belongs to a successor skill.
- It does not consume defect history. A historical-defect-rate calibration is a successor skill; this one notes the absence in §5.
- It does not author tests, suites, or scenarios. `extend-coverage` and `write-test-strategy` are downstream.
- It does not modify the FRD. Spec gaps surface in §5 as open questions; `update-frd-and-tests` is the motion that resolves them.
- It does not commit. The deliverable is a proposal; the user decides what lands.
