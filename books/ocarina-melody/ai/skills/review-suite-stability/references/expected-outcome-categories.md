# Expected outcome categories (the load-bearing dataset — sourced from the strategy doc)

Read these from the test-strategy doc each run — do not hardcode them in the skill. The categories rotate as the suite evolves. As a worked example
(from <https://github.com/mojo-molotov/ocarina-with-ai-example>), the three categories look like:

| Category                                             | Tests                                                                                                                                                                                                                                                                                                                | Expected on Firefox | Expected on Chrome |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------ |
| **Pass everywhere**                                  | All tests not listed in the other categories                                                                                                                                                                                                                                                                         | PASS, every replay  | PASS, every replay |
| **Intentional gap fails — red on both, by design**   | `Appointment - Past date booking accepted`; `Appointment - Server accepts empty date when client bypass applied`; `Appointments - Duplicate booking (same facility, date, program)`; `Appointments - Overlapping appointments (same date, different facilities)`; `Journey - History ordered most-recent date first` | FAIL, every replay  | FAIL, every replay |
| **Chrome BFcache reds — red Chrome / green Firefox** | `Logout - Back-button does not restore authenticated history view`; `Logout - Session holds under back-forward stress (3 cycles)`                                                                                                                                                                                    | PASS, every replay  | FAIL, every replay |

If the strategy doc updates these categories (a new gap landed, a SUT fix flipped one to green), the skill picks them up on the next run because it
reads the doc — not the skill.

The skill's classification of a per-test outcome:

- **EXPECTED PASS** — pass-everywhere category, all replays pass on that browser.
- **EXPECTED FAIL** — intentional-gap test on both browsers, all replays fail; or Chrome BFcache test on Chrome.
- **EXPECTED CROSS-BROWSER PASS** — Chrome BFcache test on Firefox, all replays pass.
- **FLAKE** — same browser, mixed PASS/FAIL across replays.
- **REGRESSION** — pass-everywhere category, ≥ 1 FAIL on either browser.
- **SURPRISE GREEN** — intentional-fail or Chrome BFcache test that unexpectedly passed on its expected-red browser. May mean the SUT fixed it; may
  mean §A-ENV-1 contention false-passed it. Verify before celebrating.
- **SURPRISE RED ON FIREFOX** — Chrome BFcache test that failed on Firefox. The BFcache exposure is supposed to be Chrome-only.

`[COPY N]`-suffixed tests are clones (`--workers 3` saturation); treat each copy as the same test (their outcomes should match the base test's
category).
