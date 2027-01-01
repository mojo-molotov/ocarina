# CURA Healthcare Service — Test Strategy

**Application:** CURA Healthcare Service — https://katalon-demo-cura.herokuapp.com/  
**Reference FRD:** `CURA_FRD.md`  
**Date:** 2026-12-29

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

Implementation rule: a gap test fails with an error named after the gap, a subclass of `KnownGapError` (`src/lib/errors.py`), never with a
`TimeoutException` or an `AssertionError`. That error is not in `transient_errors`, so the test fails once, without a retry, and the report names the
gap. For bookings, `ConfirmationPage.verify_rejected()` raises it as soon as the confirmation page is reached. Without a confirmation, it does not pass:
no refusal by CURA is known, so it fails as inconclusive, until someone writes the check for what a refusal shows. Its window is fixed (10 s,
`_REJECTION_WINDOW`) and is intentionally **independent of `--wait-timeout`**: raising the global wait for driver stability must not lengthen every
gap test.

Distinguishing a gap test from a validation pass:

- **Gap test (intentionally FAILS):** CURA _should_ reject X but doesn't. The test asserts rejection; the failure documents the gap.
- **Validation test (PASSES):** CURA _does_ correctly reject X. The test asserts rejection; the pass confirms the validation still works.

Each assertive gap test is paired with a `CURA_FRD.md` §9.x entry and an `IDENTIFIED_GAPS.md` row. The reverse is not true: a gap that only shows once
the page is modified, such as the missing server-side date check (§9.1), is documented from CURA's source and not tested. This suite does what a user
can do.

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
`get_rng().choice()` selects one per run, and `--seed` replays that selection. This means:

- Each run exercises one randomly selected path for that action, and logs its name before taking it.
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
| Book appointment without visit date                                         | Unhappy path    | PASS — the browser reports the date as missing and sends nothing                         |
| Enter on visit date field — datepicker intercepts, form not submitted       | Edge case       | PASS — the calendar opens; the form is not sent                                          |
| Book appointment with yesterday's date                                      | Business attack | **INTENTIONAL FAIL** — past-date booking accepted (FRD §9.7 gap)                         |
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
       │    ├─ Booking               — happy paths (×3 data-driven),
       │    │                           unhappy path (missing visit date),
       │    │                           business attacks (×3: past date, duplicate,
       │    │                           same day at two facilities),
       │    │                           edge cases (×2: Enter on the date field,
       │    │                           5 rapid bookings)
       │    └─ History               — view history, empty state
       │
       ├─ Profile
       │    └─ Profile access        — authenticated access, no editable field
       │
       └─ User journeys
            └─ Cross-feature flows   — book and verify all fields in history,
                                       history date ordering,
                                       sidebar navigation links (authed),
                                       sidebar Login link (logged out)
```

The smoke gate contains exactly one test: valid login. If the demo account cannot authenticate, nothing else is worth running.

### Tags

Two kinds, to run a part of the cycle with `--tag` and to filter the reports:

- **The area**, on a campaign or a suite: `smoke`, `auth`, `session`, `booking`, `history`, `profile`, `journey`.
- **The risk**, on each test that covers it: `RI-02` to `RI-10`, from `RISK_MATRIX.md`. `RI-01` and `RI-04` have no test, on purpose.

```bash
python -u src/main.py --driver-path <path/to/driver> --browser firefox --tag smoke RI-06
```

Keep `smoke` in the list: without it, the gate does not run. A tag that no test has stops the run.

The `rapid logout-relogin` session-integrity probe lives in the `Session management` suite and runs at the standard `--workers` value. (It was briefly
isolated in a `max_workers=1` campaign on the theory that its chrome failures were dyno contention — they were not: chrome's password manager was
raising a breach-detection modal on the public demo credential, which the chrome driver adapter now disables. With the modal gone the probe passes at
`--workers 3` like everything else.)

---

## 7. Pass / fail criteria

**Expected outcome against the live CURA build.** Do **not** track a total: `--workers 3` clones the single-test suites (the `[COPY N]` runs), so a
raw count depends on the run. Check the categories.

| Category           | Firefox | Chrome | Tests                                                    |
| ------------------ | ------- | ------ | -------------------------------------------------------- |
| Known gaps of CURA | red     | red    | The first four rows of §8                                |
| Back-forward cache | green   | red    | The last two rows of §8                                  |
| Everything else    | green   | green  | Happy and unhappy paths, edge cases, cross-feature flows |

A red outside this table is a regression, or a network error that survived its retries. A green inside it means that CURA, or the browser, changed:
find out which before touching the test.

### Retries

| What happened                                                  | Error                                                                      | Retried              |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------- |
| Too late to show up, the driver failed, an HTTP error page     | `PageVerificationError`, `WebDriverException`, `HttpErrorPageReachedError` | Yes, 4 times at most |
| The page shows a wrong result                                  | `UnexpectedResultError`                                                    | Never                |
| A known gap                                                    | A subclass of `KnownGapError`                                              | Never                |

A wrong clinic on the confirmation, or a history still open after logout, is red at the first attempt: a retry that passes would hide a defect that
comes and goes. A timeout alone accuses nobody: the check first looks for the fault on screen, and is retried when it sees nothing.

Two causes are documented, and neither is a defect of CURA or of the suite:

- **Load on the shared dyno** (`IDENTIFIED_GAPS.md` §A-ENV-1, FRD §9.10). With three browsers posting at the same moment, the Heroku dyno sometimes
  drops the second booking of a session, on any browser. It shows in `Saturation` and in `Journey - History ordered`: the confirmation does not
  arrive, so the test is retried. In the duplicate and same-day gap tests, a dropped booking looks like a rejection: a green there is only believed
  after a second run.
- **Cold dyno.** After a period of inactivity, the first requests are slow. The e2e workflow wakes the dyno first.

### Post-logout back-button tests

A **permanent security guard: do not remove, skip or loosen them on any browser.** Each has one concern:

- `Logout - Server-side session invalidation enforced on reload`: CURA closes the session. Green everywhere.
- `Logout - Back-button does not restore authenticated history view`: one back-press. Red on Chrome.
- `Logout - Session holds under back-forward stress (3 cycles)`: the same, repeated. Red on Chrome.

Chrome restores the `no-store` page from its back-forward cache, without asking the server (FRD §9.11, `IDENTIFIED_GAPS.md` §B-BROWSER-1). `back()`
then `refresh()` tells such a cached page from a page that the server allowed.

---

## 8. Known gaps

| Gap                                                          | Affected test                                                               | Error type                        | FRD ref |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- | --------------------------------- | ------- |
| Past dates are accepted                                      | `Appointment - Past date booking accepted`                                  | `PastDateBookingAcceptedError`    | §9.7    |
| The same booking is accepted twice                           | `Appointments - Duplicate booking (same facility, date, program)`           | `DuplicateBookingAcceptedError`   | §9.6    |
| Two remote facilities are accepted on the same day           | `Appointments - Overlapping appointments (same date, different facilities)` | `OverlappingBookingAcceptedError` | §9.6    |
| The history follows the order of submission, not the dates   | `Journey - History ordered most-recent date first`                          | `HistoryNotSortedByDateError`     | §9.8    |
| Chrome only: the view comes back after logout                | `Logout - Back-button does not restore authenticated history view`          | `BackForwardCacheExposureError`   | §9.11   |
| Chrome only: the same, under repeated back and forward moves | `Logout - Session holds under back-forward stress (3 cycles)`               | `BackForwardCacheExposureError`   | §9.11   |

The missing server-side check of the visit date (§9.1) has no test: see §3.

---

## 9. CI execution matrix

The `ai_proof_e2e.yml` workflow runs the full cycle on a two-browser matrix:

| Browser | Driver       | Artifacts                                                |
| ------- | ------------ | -------------------------------------------------------- |
| Firefox | geckodriver  | `screenshots-firefox`, `logs-firefox`, `reports-firefox` |
| Chrome  | chromedriver | `screenshots-chrome`, `logs-chrome`, `reports-chrome`    |

`fail-fast: false`: a failure in one browser does not stop the other. **Both jobs end red as long as the gaps of §8 exist**: compare their reds with
§7. A missing artifact fails the job too. The matrix is the cross-browser reference; never reduce it to one browser to "simplify" a run.
