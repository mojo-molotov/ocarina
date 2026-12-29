# Special handling for gap resolution

If the spec change is **"the SUT fixed a gap" / "this known-bug entry is resolved"**, the intentional-fail test against that gap is special:

1. **Do not delete it.** It stays as a regression guard.
2. **Do not silently flip its assertions.** A flipped assertion that passes for the wrong reason (e.g. a transport flake mimicking rejection) is
   exactly the trap the original misdiagnosis-prevention rules guard against.
3. **Walk the resolution evidence with the user.** Did the SUT actually fix it? When was the fix observed? Is the fix server-side,
   deployment-specific, or behind a feature flag?
4. If the resolution is confirmed:
   - **Reframe the test** — change the assertion from "must NOT confirm" to "must confirm" (or the appropriate inversion). The test name should also
     flip: e.g. `Appointment - Past date booking accepted` → `Appointment - Past date booking rejected`. **Surface this rename for the user.**
   - **Move it in the test-strategy doc** — from the "Intentional gap fails" category to the "Pass everywhere" category. Update the coverage row's
     "Type" column from "Business logic vulnerability" / **INTENTIONAL FAIL** to "Happy path" / PASS or similar. Update the known-gaps table — remove
     the row.
   - **Update the gap inventory** — mark the entry resolved (or remove it, citing the resolution date and the PR / deployment that fixed it).
5. **If the resolution is NOT confirmed** (probe shows the gap is still real on deployment): the spec update was premature; back it out or mark
   provisional.

Same logic for documented cross-browser reds. If a browser's behaviour changed (a Chrome version stops admitting `no-store` pages to BFcache, say),
apply the same reframing path.
