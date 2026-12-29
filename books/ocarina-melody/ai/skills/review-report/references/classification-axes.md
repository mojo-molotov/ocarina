# The classification axes

### FAIL classes (three primary)

1. **Test-body FAIL** — the assertion in the test chain or a step inside `drive_page` raised. The log shows the exception and the line in the scenario
   / POM. This is the "default" FAIL and the only one most readers expect.
2. **Setup FAIL** — the test never reached the body; `setup` raised. Per Ocarina's scenario contract (see
   `<gitignored>/ocarina/.../custom_types/scenario.py`): if setup raises, the test chain is **skipped**, teardown still runs, and the test is marked
   accordingly. **Read carefully**: this can present as a SKIP in the report (not a FAIL) depending on the framework's encoding. Confirm by reading
   the log.
3. **Teardown FAIL** — the test body passed (or failed for a body reason), but teardown itself raised. Often a leaked cookie, an unclosed alert, a
   driver crash on logout. Reads differently from body FAILs because the _failure didn't cause the test_; the failure happened _cleaning up_ the test.

### SKIP classes (four primary)

1. **Static SKIP** — the test was authored with `skipped=True`. Intentional, no investigation needed. Confirm in the source
   (`grep -n "skipped=True"`).
2. **Smoke-gate SKIP** — a smoke test failed and the main campaigns were cut by the cycle's smoke gate (see
   `<gitignored>/ocarina/.../dsl/testing/oc_test_cycle.py`: _"Main sequences are skipped if any smoke test failed."_). The skipped tests are _fine_;
   the real signal is the smoke failure that triggered the cut.
3. **Setup-error SKIP** — the test's `setup` raised, so the body was skipped (the Ocarina contract above). The test wasn't _deliberately_ skipped; it
   was **forced** to skip by a failed precondition. Reads as a real investigation target — same gravity as a FAIL.
4. **Cycle-policy SKIP** — the cycle / campaign / suite policy excluded the test from this run (a tag filter, a `--workers` partition, an exit-early
   policy). Reads as "expected for this run shape, not a defect".

Two SKIPs with identical encoding in the JSON can have wildly different meaning; the _only_ way to tell them apart is the log + the source.

### Cross-axis: did retries (test lives) get used?

For every test, green ones included, look for retries in the terminal output (below). A test that died on its first life is a different signal from
one that died after exhausting all lives — the second is closer to a chronic flake or a real defect (per `analyse-flakiness`).

**Where a retry can be seen**

Neither the JSON nor the log files show it: Ocarina erases the log of an attempt before the next one. Only the terminal output has the line
`Test died! Life: 1/5`, with the error just above. Ask for that output (in the CI, the log of the job). Without it, write "retries: not checked",
never "no retry".

A green after a retry is a finding when the first error is about a result, such as a wrong value: the page object raises an error that should not be
in `transient_errors`.
