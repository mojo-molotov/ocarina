# Recommend the two-test split (per candidate where the flake is real)

For each confirmed candidate:

- **First-try variant**: existing test renamed / cloned, calling the **base operation method** directly (e.g. `login_without_otp`). This becomes an
  intentional fail. Filed in the test-strategy doc under intentional-gap-fails; filed in the gap inventory with the flake description and the observed
  signature.
- **With-retries variant**: existing test (or new sibling), calling the **`_with_retries` wrapper** with an explicit `retries=N`. The N is the user's
  call — start with 1 or 2; if more is needed, the flake is severe enough to surface differently (probably a SUT bug worth filing in its own right).

Name the split clearly: `<original test name>` becomes `<original test name> (first-try)` and `<original test name> (with-retries)`. The first-try
variant's test name reads as a question to the SUT team: _"the SUT should accept this on first try"_.
