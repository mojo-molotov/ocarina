---
name: review-submit-dispatchers
description:
  'Find form submits and confirm actions tied to one path instead of a random dispatcher (click, Enter in a field, Enter on the button). Use when
  asked to review submit methods, Enter-key coverage or form-handling POMs. Proposes the block, never rewrites. Skip for page checks after submit
  (`review-unverified-transitions`).'
---

# Review — submit/confirm dispatcher coverage

Audits POMs for **commit-style actions** that should run through a random dispatcher instead of hardcoding one interaction path. The point: a real
user can submit a form by clicking the button, pressing Enter in a text field, or pressing Enter on the focused submit button. A test that only ever
clicks misses Enter-on-button regressions; one that only ever presses Enter on a field misses click-handler regressions. Hardcoding one path silently
narrows what the suite probes.

The discipline (from `CLAUDE.md` → "Form submission paths"):

- Click the submit control — always legitimate.
- Enter on a focused text input — HTML implicit submission, legitimate **unless** a JS widget bound to that input intercepts Enter (the SUT's
  Bootstrap datepicker on `txt_visit_date` is the example — Enter there toggles the calendar instead of submitting).
- Enter on a focused submit button — a focused button activates on Enter; legitimate.

The **dispatcher pattern is adapter-neutral** (a `dict[str, Effect]` of submission paths, one chosen at random); only the primitives differ. The
snippets below are the **Selenium** form (`WebDriverWait(...).click()` / `.send_keys(Keys.ENTER)`); on the **Playwright** adapter the same dispatcher
holds lambdas of `self._driver.submit(lambda page: page.locator(sel).first.click())` / `.press("Enter")` (worked example: `DashboardLoginPage`'s
`_login_*_action_dispatchers` in `ocarina-with-playwright`). Audit for the coverage, not the API.

The audit surfaces gaps. **It never edits POMs.** A dispatcher is a deliberate API choice; the audit only makes the gap visible.

Default target: `src/pages/`. For a different target, ask the user.

## The pattern

Read `references/pattern.md` before you start: it has the details.

## What counts as a "commit-style action"

A POM method qualifies when **all** of these are true:

- It commits an intent (sends data, finalises an interaction, navigates _because_ of an explicit user click). Examples: a form submit, a "Confirm"
  button, "Send", "Save", "Place order", and — at the borderline — discrete commit-flavoured clicks like "Go to Homepage" on an empty-state page (a
  borderline case from <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>).
- It maps to a single underlying browser command (a click) but the same outcome is reachable via Enter on the focused button — and, for form submits
  with text inputs upstream, via Enter on those inputs.
- A miss on any one of those paths would be a real defect from a user's point of view.

It does **not** qualify when:

- The element isn't a button-like submit (a plain `<a href>` that navigates — Enter on the anchor is just the browser default, no value in a separate
  path).
- The action is a step _within_ a form (selecting a dropdown, ticking a checkbox, typing into a field). Those aren't commits.
- The "click" is sidebar navigation through a non-form path (`Sidebar` go-to-link methods — these are anchors with side-effects, and a dispatcher buys
  little). Surface only if the user explicitly asks.

## Method-name patterns to scan for

Read `references/method-name-patterns-to-scan-for.md` before you start: it has the details.

## Procedure

### 1. Locate POMs in the target

```bash
find <target> -name "*.py" -not -name "__init__.py"
```

### 2. Per POM, find commit-style methods

Read each method matching the patterns above. For each, classify how the method drives the action:

- **Hardcoded single path** — the method body is one `WebDriverWait(...).click()` or one `send_keys(Keys.ENTER)`, no dispatcher dict, no
  `random.choice`.
- **Random dispatcher** — the method body calls `random.choice` over a `dict[str, Effect]` (or equivalent) declared on the class.

### 3. Classify each method

| Tier      | When                                                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **High**  | A canonical commit (`submit*`, `confirm*`) is hardcoded to one path. Must have a dispatcher.                                                                                                           |
| **Maybe** | A borderline commit (`click_go_to_homepage` and friends) is hardcoded to one path. Judgment call — flag with the trade-off.                                                                            |
| **Ok**    | Method uses a random dispatcher. Do not surface. Optionally note dispatcher composition if it looks thin (e.g. button-click only when the form has text inputs that should also be in the dispatcher). |

### 4. Diagnose each High / Maybe

For each, propose the dispatcher concretely:

- List the paths it should cover. Mirror existing naming (`click_<action>_button`, `enter_on_<field>_field`, `enter_on_focused_<action>_button`).
- **Skip Enter-on-input** if the field has a JS widget that intercepts Enter (Bootstrap datepicker, etc.). Note this explicitly when skipping.
- Write the dispatcher block as it would appear in the POM (matching the codebase's idiom: `dict[str, Effect]` keyed by path name; `random.choice`
  selection in the public method; `# noqa: S311` on the `random.choice` line).

### 5. Report

Use the template and the rules in `references/report-template.md`.

### 6. Stop. The user decides.

Do not edit POMs. Do not propose a sweeping fix commit. The dispatcher composition is a per-form judgement (the Enter-on-input caveat for datepicker
inputs is the canonical case). Surface the proposal; the user picks the paths.

## Examples

1. Good — canonical commit with a dispatcher (do **not** surface)
2. Violation — would surface as **High**
3. Borderline — would surface as **Maybe**

See `references/examples.md`.

## When to run this skill

- The user asks: "are the submit paths covered?", "review dispatchers", "is there Enter-key coverage on this form?", "audit POM submits".
- A PR adds or modifies a POM method that commits (submits, confirms, sends).
- A new POM with a form is introduced.
- A release-hardening pass.

You may run it without prompting if a diff you're already reviewing adds a `submit*` / `confirm*` method without a dispatcher.

## What this skill does NOT do

- It does not edit POMs.
- It does not exhaustively enumerate every interaction path on every action — the point is **commit-style** actions specifically, where multiple paths
  are realistic and a miss is a real defect.
- It does not enforce running every combination per test — `random.choice` + `--workers N` cloning + cycle repetition is by design how coverage adds
  up across runs. The audit only checks that the dispatcher exists; running it is the framework's job.
- It does not maintain the test-strategy doc §4's dispatcher table. When a dispatcher is added or removed, that table updates in the same PR as the
  POM change — but that's authoring, not auditing.
