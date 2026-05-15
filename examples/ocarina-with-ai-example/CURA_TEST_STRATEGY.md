# CURA Healthcare Service — Test Strategy

**Application:** CURA Healthcare Service — https://katalon-demo-cura.herokuapp.com/  
**Reference FRD:** `CURA_FRD.md`  
**Date:** 2026-05-05

---

## 1. Scope

End-to-end functional testing of the CURA Healthcare Service web application through a browser. Covers authentication, appointment booking,
appointment history, patient profile, and cross-feature user journeys.

**Out of scope:** performance, load, accessibility, email/SMS notifications, cancellation/rescheduling, payment, admin interface, API layer.

---

## 2. Test objectives

1. Verify that all functional requirements in `CURA_FRD.md` are met.
2. Verify that invalid inputs and dangerous usage patterns are correctly rejected.
3. Document gaps where the application accepts inputs it should not — as failing tests that remain in the suite until the gap is fixed.

---

## 3. Test types

### Happy path

Exercises the nominal flow with valid inputs and an authenticated user. Verifies that the system produces the correct output (confirmation, history
entry, etc.). One test per distinct flow; data-driven where the flow is identical and only inputs vary.

### Unhappy path

Exercises flows where the user provides invalid input or acts outside their authorisation. The test **passes** when the application responds with the
correct rejection (error message, redirect, blocked submission). These are not gap tests — they verify existing, correct validation.

Examples:

- Login with invalid credentials → error message displayed
- Login with empty credentials → error message displayed
- Unauthenticated access to history → redirect to homepage
- Appointment submission without a visit date → form blocked by required-field validation

### Edge case / boundary

Exercises the limits of what the application is supposed to accept or reject, where the specification is unclear or the behaviour is surprising.
Paired with a `CURA_FRD.md` note when a gap is found.

### Business attack / gap test (assertive)

Exercises usage patterns that a well-designed healthcare system should prevent but CURA does not. These tests **intentionally fail** against the
current build to document the gap; they will pass once CURA enforces the missing constraint.

Implementation rule: gap tests must fail with a clear, specific message — not a generic `TimeoutException`. They use
`ConfirmationPage.verify_not_confirmed()`, which checks `url_contains("appointment.php")` (fast, not DOM-dependent, not blocked by HTML5 validation
popups). The assertion window is fixed at `_NOT_CONFIRMED_TIMEOUT` (10 s, defined in `confirmation.py`) and is intentionally **independent of
`--wait-timeout`**: bumping the global wait flag for driver stability must not silently inflate every gap test's assertion budget.

Distinguishing a gap test from a validation pass:

- **Gap test (intentionally FAILS):** CURA _should_ reject X but doesn't. The test asserts rejection; the failure documents the gap.
- **Validation test (PASSES):** CURA _does_ correctly reject X. The test asserts rejection; the pass confirms the validation still works.

Each assertive gap test is paired with a `CURA_FRD.md` §9.x entry and an `IDENTIFIED_GAPS.md` row.

### Exploratory / observed-behaviour

Documents what CURA actually does when no requirement is specified. These tests **pass** and record the observed behaviour both in the per-test log
and in the FRD. They exist to answer "is X reasonable behaviour or a gap?" before any test is written against X.

When to add one:

- A business-logic constraint is plausible but absent from the FRD ("can I book the same date twice in different slots?").
- Decide before writing: is the current behaviour reasonable (→ exploratory / pass) or a gap (→ assertive / intentional fail)?
- Always pair with an FRD update.

Example: `saturation_booking.py` — 5 consecutive bookings on different dates in one session, all accepted; documents the absence of a rate limit.

### Permanent security regression fixture

A small subset of tests guard against regressions in browser/runtime behaviour that varies across browser versions and CI environments — most notably
back-forward-cache (BFcache) session handling after logout. These are **never** removed, disabled, or skipped just because they pass "everywhere we've
checked": their value is precisely in catching divergence across the multi-browser matrix.

Currently, in `session_management.py`: `post_logout_server_invalidation` (server-side invalidation on reload — green on both browsers),
`post_logout_bfcache_exposure` (single back-press must not restore the authenticated view), and `post_logout_frenetic_navigation` (the same under
repeated back/forward churn). The latter two are green on Firefox and red on Chrome — the Chrome back-forward-cache finding (FRD §9.11).

---

## 4. Interaction path coverage via random dispatchers

A single UI action (login submit, appointment submit) can be triggered in multiple equivalent ways: click the button, press Enter on a focused field,
press Enter on the focused button. Exhaustively enumerating all combinations in the test suite would produce noise without proportional value.

Instead, each POM method that has multiple valid interaction paths uses a **random dispatcher** — a `dict[str, Effect]` keyed by path name, from which
`random.choice()` selects one per run. This means:

- Each run exercises one randomly selected path for that action.
- Across repeated runs (CI history, `--workers N` copies, local reruns), all paths are covered without a combinatorial test explosion.
- The `--workers N` test-duplication feature amplifies this: with `--workers 3`, a test runs three times in the same cycle, each copy likely picking a
  different dispatcher path.

**Current dispatchers:**

| POM               | Method           | Paths                                                                          |
| ----------------- | ---------------- | ------------------------------------------------------------------------------ |
| `LoginPage`       | `submit_login()` | click button / Enter on username / Enter on password / Enter on focused button |
| `AppointmentPage` | `submit()`       | click button / Enter on focused button                                         |

`AppointmentPage.submit()` has no Enter-on-text-input path: the form's only text input (`txt_visit_date`) has a Bootstrap datepicker that intercepts
Enter to toggle its calendar instead of submitting (the dedicated test `enter_on_visit_date_no_submit` asserts exactly that). Its two paths are
therefore both on the submit button — click, and Enter while focused.

This is a deliberate test design choice, not a coverage gap. It is documented here so that reviewers do not mistake the randomness for non-determinism
in the assertions — the _outcome_ asserted is always deterministic; only the _interaction path_ varies.

---

## 5. Coverage

### Authentication

| Scenario                                                | Type           | Expected result                                                                                                                                                   |
| ------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login with valid credentials                            | Happy path     | PASS — authenticated, redirected to appointment form                                                                                                              |
| Login with invalid credentials                          | Unhappy path   | PASS — "Login failed!" error displayed                                                                                                                            |
| Login with empty credentials                            | Unhappy path   | PASS — "Login failed!" error displayed                                                                                                                            |
| Login with lowercase username (`john doe`)              | Unhappy path   | PASS — "Login failed!" error displayed (authentication is case-sensitive)                                                                                         |
| Login with uppercase username (`JOHN DOE`)              | Unhappy path   | PASS — "Login failed!" error displayed (authentication is case-sensitive)                                                                                         |
| Access history without authentication                   | Unhappy path   | PASS — redirected to homepage                                                                                                                                     |
| Access appointment form without authentication          | Unhappy path   | PASS — redirected to homepage                                                                                                                                     |
| Access profile page without authentication              | Unhappy path   | PASS — redirected to homepage                                                                                                                                     |
| Logout via sidebar link                                 | Happy path     | PASS — session cleared, redirected to homepage (drives the real sidebar Logout link)                                                                              |
| Logout via logout URL                                   | Happy path     | PASS — session cleared, redirected to homepage (direct navigation to `authenticate.php?logout`)                                                                   |
| Access protected page after logout                      | Happy path     | PASS — history inaccessible; session correctly invalidated                                                                                                        |
| Server-side session invalidation enforced on reload     | Happy path     | PASS — forced reload after logout redirects away from history, on both browsers                                                                                   |
| Back-button does not restore authenticated history view | Security guard | PASS (firefox) — back-navigation re-requests, server redirects; FAIL (chrome) — back-forward cache restores the no-store view (FRD §9.11)                         |
| Back/forward stress — 3 cycles after logout             | Security guard | PASS (firefox) — history view not restored on any cycle; FAIL (chrome) — back-forward cache restores it every cycle (FRD §9.11)                                   |
| Rapid logout-relogin — 3 cycles, probe session bleed    | Happy path     | PASS — no history-bleed between sessions, on both browsers (chrome's earlier failure was the password-breach modal, §A-ENV-2, now disabled in the driver adapter) |

### Appointment booking

| Scenario                                                                    | Type            | Expected result                                                                          |
| --------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------- |
| Book appointment — Tokyo + hospital readmission                             | Happy path      | PASS — all confirmation fields verified (facility, readmission, program, date, comment)  |
| Book appointment — Hongkong, no readmission                                 | Happy path      | PASS — all confirmation fields verified                                                  |
| Book appointment — Seoul, no readmission                                    | Happy path      | PASS — all confirmation fields verified                                                  |
| Book appointment without visit date                                         | Unhappy path    | PASS — required-field validation blocks submission                                       |
| Enter on visit date field — datepicker intercepts, form not submitted       | Edge case       | PASS — Bootstrap datepicker intercepts Enter; no form submission                         |
| Book appointment with yesterday's date                                      | Business attack | **INTENTIONAL FAIL** — past-date booking accepted (FRD §9.7 gap)                         |
| Book appointment without date after removing required attribute             | Business attack | **INTENTIONAL FAIL** — server accepts empty date (FRD §9.1 gap)                          |
| Duplicate booking (same patient, same facility, same date, same programme)  | Business attack | **INTENTIONAL FAIL** — CURA accepts exact duplicate booking (FRD §9.6 gap)               |
| Same-day booking at geographically remote facilities (ghost-booking attack) | Business attack | **INTENTIONAL FAIL** — CURA accepts same-day booking at a second facility (FRD §9.6 gap) |
| Rapid-fire booking across 5 different dates at the same facility            | Edge case       | PASS — distinct slots accepted, no rate limit observed                                   |

### Appointment history

| Scenario                                        | Type       | Expected result                                                        |
| ----------------------------------------------- | ---------- | ---------------------------------------------------------------------- |
| View history after booking                      | Happy path | PASS — booking appears in history                                      |
| History empty state on fresh login (REQ-HIST-4) | Happy path | PASS — "No appointment." message and "Go to Homepage" button confirmed |

### Patient profile

| Scenario                                          | Type       | Expected result                                            |
| ------------------------------------------------- | ---------- | ---------------------------------------------------------- |
| Access profile page when authenticated (FRD §4.5) | Happy path | PASS — section #profile present; no editable fields (§9.2) |

### User journeys

| Scenario                                                | Type            | Expected result                                                                                     |
| ------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------- |
| Book appointment then verify all fields in history card | Cross-feature   | PASS — all booking fields match history card                                                        |
| History ordered most-recent date first (FRD §4.4)       | Business attack | **INTENTIONAL FAIL** — CURA renders history in submission order, never sorts by date (FRD §9.8 gap) |
| Sidebar navigation links route to their pages           | Cross-feature   | PASS — sidebar History / Profile / Home links each navigate to the right page                       |
| Sidebar Login link routes to the login page             | Cross-feature   | PASS — logged-out sidebar Login link navigates to the login page                                    |

---

## 6. Suite and campaign organisation

```
E2E Cycle
  │
  ├─ Smoke gate (fail-fast — skips main run if this fails)
  │    └─ Prerequisites
  │         └─ Authentication baseline
  │              └─ Valid login
  │
  └─ Main (runs only if smoke passes)
       ├─ Authentication
       │    ├─ Session management    — logout (×2: sidebar link, logout URL),
       │    │                           post-logout access blocked,
       │    │                           server-side invalidation on reload,
       │    │                           back-button BFcache exposure,
       │    │                           back/forward frenetic stress (3 cycles),
       │    │                           rapid logout-relogin
       │    └─ Failure modes         — invalid/empty/wrong-case login,
       │                               unauthenticated history, appointment,
       │                               and profile access
       │
       ├─ Appointments
       │    ├─ Booking               — happy paths (×3 data-driven), unhappy path,
       │    │                           business attack tests (×3), edge case
       │    └─ History               — view history
       │
       ├─ Profile
       │    └─ Profile access        — authenticated access; empty state confirmed
       │
       └─ User journeys
            └─ Cross-feature flows   — book and verify all fields in history,
                                       history date ordering,
                                       sidebar navigation links (authed),
                                       sidebar Login link (logged out)
```

The smoke gate contains exactly one test: valid login. If the demo account cannot authenticate, nothing else is worth running.

The `rapid logout-relogin` session-integrity probe lives in the `Session management` suite and runs at the standard `--workers` value. (It was briefly
isolated in a `max_workers=1` campaign on the theory that its chrome failures were dyno contention — they were not: chrome's password manager was
raising a breach-detection modal on the public demo credential, which the chrome driver adapter now disables. With the modal gone the probe passes at
`--workers 3` like everything else.)

---

## 7. Pass / fail criteria

**Current expected outcome against the live CURA build.** Do **not** track a pass/fail total: `--workers 3` randomly clones single-test suites (the
`[COPY N]` runs), so any raw count is inflated, run-dependent, and meaningless. What is stable — and what a reviewer should check — is the
_categories_ below: which tests pass, which are intentionally red, and which are the documented cross-browser reds.

- **Everything passes on both browsers except the two categories that follow** — every happy path, unhappy path, edge case, and cross-feature flow:
  datepicker Enter behaviour, case-sensitive authentication, logout via both the sidebar link and the logout URL, sidebar navigation links,
  server-side session invalidation on reload, the back-button BFcache exposure check, the back/forward frenetic stress, the rapid logout-relogin
  session-bleed probe, and the rest.
- **Intentional gap fails — red on both browsers, by design:** past-date booking (§9.7), server-side date bypass (§9.1), history rendered in
  submission order rather than by date (§9.8), duplicate booking accepted (§9.6), same-day geographic impossibility (§9.6). Each stays red until CURA
  enforces the missing constraint.
- **Expected cross-browser reds — red on chrome, green on firefox:** `Logout - Back-button does not restore authenticated history view` and
  `Logout - Session holds under back-forward stress (3 cycles)`. Chrome's back-forward cache restores the `no-store` history view after logout with no
  server round-trip (FRD §9.11, `IDENTIFIED_GAPS.md` §B-BROWSER-1) — one checks a single back-press, the other that it holds under repeated
  back/forward churn. Documented browser-behaviour findings, not regressions — the companion
  `Logout - Server-side session invalidation enforced on reload` passes on both browsers, proving CURA's server-side invalidation is correct.
- **Under `--workers 3`**: tests that do rapid 2nd-in-a-row POSTs (saturation, history ordering's second booking) can hit the §A-ENV-1 / FRD §9.10
  shared-dyno contention flake. This is matrix-wide — three browser instances hammering one Heroku eco dyno — not a browser-specific quirk; it has
  reproduced on chrome and any browser is exposed. `TimeoutException` is in `transient_errors`, so a single occurrence auto-retries; a failure
  surviving all retries with that signature is the documented artifact, not a regression.

Note on per-day uniqueness: CURA has no enforced per-day uniqueness constraint. Earlier local observations of rejection were coincidental — caused by
pre-existing account state from prior runs on those specific calendar dates. With a clean CI environment and `--workers 3`, CURA accepts all bookings
including exact duplicates and same-day overlapping facilities. Both are confirmed §9.6 gaps.

Note on saturation test: passes when the Heroku instance is warm (first requests already handled). When Heroku is cold (dyno sleeping), booking 2
confirmation may time out; `TimeoutException ⊆ WebDriverException` triggers auto-retry. Treat a saturation fail on first run after inactivity as a
known cold-start flake, not a regression.

Note on `--workers 3` shared-dyno contention: when three browser workers post second-in-a-row requests within the same moment against a single Heroku
eco dyno, the dyno intermittently fails to redirect one of them — the POST appears accepted but no confirmation/redirect lands within 10 s. This is
matrix-wide (three instances hammering one low-concurrency dyno), not a browser-specific quirk; it reproduced on chrome in this campaign's runs and
any browser is exposed. Not a CSRF problem — per §9.9 the deployed forms have no token — and not a SUT bug at single-worker (one worker books two
consecutive appointments cleanly in <1 s each). Shows up in `Saturation` and `Journey - History ordered`, and can false-negative the
duplicate/overlapping gap tests. `TimeoutException` is in `transient_errors`, so a single occurrence auto-retries; documented here and in
`IDENTIFIED_GAPS.md` §A-ENV-1 so reviewers don't chase it as a CSRF or driver bug.

Note on chrome and the password-breach modal: `rapid logout-relogin` once failed on chrome and was wrongly lumped in with the contention flake above.
The real cause was Chrome's password manager raising a breach-detection modal on the public demo credential, swallowing all post-login input
(`IDENTIFIED_GAPS.md` §A-ENV-2). The chrome driver adapter now disables the password manager, so the test passes at `--workers 3` on both browsers.

Any failure outside the intentional gap fails and the expected chrome BFcache reds listed above (plus the `--workers 3` contention flake) is either a
regression or a transient network error. Transient errors are auto-retried; persistent failures require investigation.

Note on the post-logout back-button tests: these are a **permanent security regression guard — do not remove or skip them on any browser.** Three
tests, each one concern:

- `Logout - Server-side session invalidation enforced on reload` — forces a server round-trip (reload) and confirms CURA's session invalidation is
  correct. Green on every browser.
- `Logout - Back-button does not restore authenticated history view` — checks a single back-press does not redisplay the authenticated view. Green on
  firefox, **red on chrome**.
- `Logout - Session holds under back-forward stress (3 cycles)` — checks the same thing holds under repeated back/forward churn. Green on firefox,
  **red on chrome**.

The chrome reds are the finding: chrome's back-forward cache restores the `no-store` page from a local snapshot with no server round-trip, so the back
button exposes the authenticated view after logout — both on a single press and on every cycle of churn. Back-forward-cache behaviour varies by
browser and version, which is exactly what the multi-browser matrix exists to surface (FRD §9.11, `IDENTIFIED_GAPS.md` §B-BROWSER-1). Do not "make the
matrix green" by loosening these. The detection mechanism — `back()` then `refresh()`, see CLAUDE.md "Confirming a back-forward-cache exposure" — is
the standard way to tell a BFcache restore apart from a genuine server allow.

---

## 9. CI execution matrix

The `ai_proof_e2e.yml` workflow runs the full cycle on a two-browser matrix:

| Browser | Driver       | Artifacts                                                |
| ------- | ------------ | -------------------------------------------------------- |
| Firefox | geckodriver  | `screenshots-firefox`, `logs-firefox`, `reports-firefox` |
| Chrome  | chromedriver | `screenshots-chrome`, `logs-chrome`, `reports-chrome`    |

Both jobs run with `fail-fast: false` — a failure in one browser does not abort the other. Both must pass before calling the suite green. The matrix
is the canonical cross-browser baseline; never collapse it to a single browser to "simplify" a run.

---

## 8. Known gaps

| Gap                                                                                                                | Affected test                                                                       | FRD ref |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ------- |
| No temporal validation — past dates accepted without rejection                                                     | `Appointment - Past date booking accepted (FRD §9.7 gap)`                           | §9.7    |
| No server-side visit date validation — server accepts empty date after client bypass                               | `Appointment - Server accepts empty date when client bypass applied (FRD §9.1 gap)` | §9.1    |
| No uniqueness constraint — CURA accepts duplicate bookings (same patient, facility, date, programme)               | `Appointments - Duplicate booking (same facility, date, program)`                   | §9.6    |
| No geographic-conflict detection — CURA accepts same-day bookings at geographically remote facilities              | `Appointments - Overlapping appointments (same date, different facilities)`         | §9.6    |
| History rendered in submission order — CURA never sorts by visit date, contradicting "most-recent date first" spec | `Journey - History ordered most-recent date first (FRD §4.4)`                       | §9.8    |
