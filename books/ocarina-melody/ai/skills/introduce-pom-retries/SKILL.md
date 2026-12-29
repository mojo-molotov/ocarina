---
name: introduce-pom-retries
description:
  'Propose retries for a flaky POM operation through a separate `_with_retries` wrapper, split into a first-try test and a with-retries test. Use when
  asked to add POM retries, find POM methods that need them, or harden a flaky POM operation. Skip for whole-test retries and transient-error
  classification (`analyse-flakiness`).'
---

# Introduce POM retries — and split the test in two to prove the flake

A flakiness-mitigation skill. Ocarina has two retry layers already: the test-life budget (retry the _whole test_) and the transient-error classifier
(which exceptions are retryable). This skill adds a third, finer-grained layer:

> _A separate `_with_retries` wrapper method re-attempts a POM operation N times before surrendering — bounded by a wait, with a count, observable in
> logs._

The philosophy from `CLAUDE.md` and the project's discipline:

- We don't fail a test on a transient symptom that a real user would never notice.
- When a POM operation needs internal retries to be reliable, that _is_ a flake — and a flake should be **demonstrated**, not buried.

So the discipline isn't _"add retries and move on"_. It's:

1. **Add a `_with_retries` wrapper method beside the POM operation** — so the flake stops killing coverage.
2. **Split the affected test into two**:
   - A **first-try** variant that calls the **base operation method** directly (no retries). This test is an **intentional fail** until the SUT is
     fixed. It keeps the bug visible in the report; the team sees it every run.
   - A **with-retries** variant that calls the **`_with_retries` wrapper**. This test passes; the suite stays useful as coverage while the SUT defect
     waits to be fixed.

Together, the pair definitively proves the flake exists _and_ keeps coverage usable. Once the SUT is fixed, the first-try test starts passing and the
team can either delete the split (merge back) or keep both as regression guards.

## The flake signature that justifies POM retries

Read `references/flake-signature-that-justifies-pom-retries.md` before you start: it has the details.

## The retry shape — a separate `_with_retries` wrapper method

**Do not add a `retries` parameter to the operation.** Keep the base operation method exactly as it is and add a **separate wrapper method** beside it
that calls the base method in a loop. This is the established `ocarina-example` pattern — see `DashboardLoginPage.login_without_otp` +
`login_without_otp_and_with_retries`, `CorsicamonPage.enter_fresh_corsicamon_id` + `enter_fresh_corsicamon_id_with_retries`, `ChaoticFormPage`'s
`_fill_form_and_send_it` + `fill_form_and_send_it_with_retries` in <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-example>.

1. Naming

Read `references/retry-shape.md` before you start: it has the details.

## The base method must be idempotent — that is the reset discipline

Read `references/base-method-must-be-idempotent.md` before you start: it has the details.

## Procedure

### Step 1 — Inventory the candidate POM methods

```bash
grep -rn "def " src/pages --include="*.py" | grep -v "^.*:[^:]*:def __"
```

For each method, note: what operation it performs, what exceptions it can raise, whether its flake history is observable in logs / reports.

### Step 2 — Walk the flake signature checklist per candidate

Read `references/walk-the-flake-signature-checklist-per-candidate.md` before this step: it has the details.

### Step 3 — Cross-check with run history

Read `references/cross-check-with-run-history.md` before this step: it has the details.

### Step 4 — Recommend the two-test split (per candidate where the flake is real)

Read `references/recommend-the-two-test-split.md` before this step: it has the details.

### Step 5 — Surface the catalogue

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each candidate resolves as:

- **Retry + split** — the user (or follow-up edit motion) adds the `_with_retries` wrapper method beside the base operation and creates the two-test
  split.
- **Retry without split** — discouraged but allowed if the user explicitly waives the demonstration discipline. Surface the trade-off (silence the
  flake from the report at the cost of losing pressure on the SUT team).
- **Defer** — record for the next stability pass.
- **Reject** — flake doesn't fit the POM-retry signature; pursue the cross-referenced motion instead.

## Hard rules

- **Five-question checklist is non-negotiable.** A POM retry that doesn't pass the checklist is hiding a problem rather than handling one.
- **Two-test split is the philosophy.** Adding retries without splitting silences the flake and loses pressure on the SUT team. The split keeps both
  benefits.
- **The retry is a separate wrapper method, not a parameter.** `<operation>_with_retries` sits beside the base method and calls it in a loop. The base
  method's signature and call sites are never touched — the wrapper is purely additive. This is the `ocarina-example` pattern.
- **The base operation method must be idempotent.** Every retry re-calls it, so it resets its own preconditions each call (`clear()` before
  `send_keys`, re-set widgets, dismiss its own leftovers). `send_keys` appends — a base method without `clear()` submits doubled input on the second
  call. Re-arming the SUT needs _around_ the operation (a network-error "retry" button) belongs in the wrapper, between attempts.
- **`retries` is validated, not defaulted.** The wrapper exists to retry; assert a positive count (`validate(retries).assert_that(is_positive)` in
  `ocarina-example`) rather than letting a zero silently mean "single attempt".
- **Re-attempt is outcome-driven.** The loop breaks when the success condition is _observed_ (the form gone, the draw complete), not when a particular
  exception was caught. Real errors from the base operation still bubble.
- **When the attempts run out, it raises `UnexpectedResultError`** (`while … else`). Never a success message after a loop that failed.
- **Every failed attempt warns and screenshots.** `logger.warning(...)` with `Life: N/retries` + current URL, and a `WARNING`-category screenshot.
  That trail is the empirical evidence the flake exists — the two-test split rests on it.
- **Cross-check the environmental section of the gap inventory before recommending.** Environment artifacts are not POM-fixable.
- **Static review only.** The skill surfaces; the user applies. The retry implementation is authoring data — per the project's discipline.
- **The N (retry count) is the user's call.** The skill suggests 1 or 2; the user picks. A POM that needs 5+ retries to be reliable is surfacing a SUT
  defect worth filing separately, not a tuning question.
- **When the SUT is fixed, the split should be revisited.** The first-try variant starts passing → merge back, or keep both as regression guards.
  Don't leave intentional-fail tests lying around once the gap is closed.
- **Per `CLAUDE.md`: security testing is functional and static — never active.** This skill respects the line.

## When to run this skill

See `references/when-to-run-this-skill.md`.

## What this skill does NOT do

- It does not modify any POM. Surfaces; user applies.
- It does not unilaterally add retries to suppress flakes. The two-test split is the philosophy — silencing without demonstrating is rejected.
- It does not pick the retry count N. Suggests 1 or 2; user decides.
- It does not author the two-test split's test names or the test-strategy doc / the gap inventory updates. Recommends the shape; the user (via
  `update-frd-and-tests`) applies.
- It does not run the suite to validate the retry shape. Verification is the user's motion.
- It does not modify Ocarina internals (the test-life budget, the transient classifier). Those layers are out of scope; this skill stays at the POM
  layer.
- It does not include attack-shape retries. Per `CLAUDE.md`.
