# Where everything is

A commit that adds, removes, renames or moves a file under `src/` updates this page: a wrong map is worse than none.

```
README.md                              # what this is, how to run it
LAYOUT.md                              # this file
CLAUDE.md                              # rules for an AI agent: generated, then the project's own part
CLAUDE.profile.md                      # what an agent may do here (open public demo)
.ocarina-context/CLAUDE.full.md        # the full rules, opened on demand
CLAUDE.local.md                        # gitignored — machine-specific paths (create if missing)
CURA_FRD.md                            # functional requirements — read before writing tests
CURA_TEST_STRATEGY.md                  # test strategy, taxonomy, expected reds and greens
IDENTIFIED_GAPS.md                     # technical inventory of CURA gaps (source-cited)
RISK_MATRIX.md                         # product risks, by impact and likelihood
src/
  main.py                              # entrypoint — run `python src/main.py`
  pages/                               # Page Object Models (POMBase + SeleniumTitleMixin)
    login.py
    appointment.py
    confirmation.py
    history.py
    home.py
    profile.py
    components/                         # shared UI components — not pages (see "Shared UI components" rule)
      sidebar.py                       # site-wide sidebar nav (logout lives here)
  lib/
    dates.py                           # date helpers (in_days, ...)
    errors.py                          # UnexpectedResultError, KnownGapError and its subclasses, HTTP errors
    connectors/test_steps/             # thin action wrappers (closure pattern)
      login.py
      appointment.py
      confirmation.py
      history.py
      home.py
      profile.py
      sidebar.py                       # connectors for the sidebar component
    ext/ocarina/adapters/
      agnostic/act.py                  # act() wrapper; names HTTP error pages
      selenium/
        browser_navigation.py          # SeleniumBackAndForwardNavigationMixin (shared back/forward)
        cli_getters.py                 # reads SeleniumCliStoreSingleton
        create_drivers_pool.py         # drivers-pool adapter — chrome with password manager off
        logs.py                        # log + screenshot handler factories
        test_suite.py                  # TestSuite adapter (autoscreen_on_fail=True)
        test_campaign.py               # TestCampaign adapter
    ext/selenium/watchers/
      php_error_watcher.py             # reports a PHP error printed on a page, nothing else
  constants/
    booking.py                         # the facilities and programs of the booking form
    urls.py                            # CURA_URL + per-page full URLs
    credentials.py                     # DEMO_USERNAME / DEMO_PASSWORD (public demo creds)
    transient_errors.py                # the errors that are retried — never a wrong result, never a known gap
  tests/
    scenarios/                         # one scenario per file; data-driven families are the only exception
      _fragments/auth.py               # reusable pre/post fragments (e.g. login_as_demo_user)
      login/
        valid_login.py
        failed_logins.py               # data-driven: invalid / empty / wrong-case credentials
        logout.py
        post_logout_access.py
        post_logout_bfcache_exposure.py
        post_logout_frenetic_navigation.py
        post_logout_server_invalidation.py
        rapid_logout_relogin.py
        unauthenticated_appointment_access.py
        unauthenticated_history_access.py
        unauthenticated_profile_access.py
      appointment/
        book_appointments.py           # data-driven: Hongkong / Tokyo+readmission / Seoul
        datasets/booking_cases.py      # parameter matrix (BookingCase tuples)
        missing_visit_date_validation.py
        past_date_booking.py
        enter_on_visit_date_no_submit.py
        duplicate_booking.py
        overlapping_appointments.py
        saturation_booking.py
      history/
        view_history.py
        empty_history.py
      journey/
        book_and_verify_history.py
        history_ordering.py
        sidebar_navigation.py
        sidebar_login_navigation.py
      profile/
        view_profile.py
    suites/
      authentication/
        baseline.py                    # Suite "Authentication baseline" — smoke gate
        session_management.py          # Suite "Session management"
        failure_modes.py               # Suite "Failure modes"
      appointments/
        booking.py                     # Suite "Booking"
        history.py                     # Suite "History"
      profile.py                       # Suite "Profile access"
      user_journeys.py                 # Suite "Cross-feature flows"
    campaigns/
      prerequisites.py                 # Smoke campaign — TestCycle.smoke_tests_campaigns
      authentication.py
      appointments.py
      profile.py
      user_journeys.py
    cycles/
      e2e.py                           # defines E2E_CYCLE_NAME = "CURA E2E"
```
