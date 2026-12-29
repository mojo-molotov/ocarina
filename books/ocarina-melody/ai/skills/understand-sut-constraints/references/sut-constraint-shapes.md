# The seven SUT-constraint shapes

### 1. Max concurrent sessions per account

The SUT caps how many sessions a single account can hold open simultaneously. Tests parallelising on a shared demo account hit the cap.

- **Concrete example**: CURA's demo account (`John Doe`) is shared across every parallel worker in `ocarina-with-ai-example`. If CURA enforces a
  session cap (verify per `empiricism`), heavy `--workers` runs would saturate it. The project's current load doesn't seem to hit it — note as
  "currently within envelope; capacity unknown".
- **Test-code symptom**: a new login attempt that should succeed gets rejected (or returns the wrong page); the test reads this as "login broken" but
  the app is doing exactly what it was told.
- **Mitigation**: distributed counter of active sessions per account; tests acquire a slot before logging in, release it on logout/teardown.

### 2. Time-windowed coarse identifiers (OTP, daily codes, hourly tokens)

The SUT issues identifiers whose uniqueness depends on time at coarse precision (seconds, minutes). Two parallel tests requesting an OTP "now" can
collide on the same code.

- **Example shape**: OTP tied to the current minute; if two tests trigger OTP issuance in the same minute, both may receive the same code, both may
  consume it, behaviour becomes undefined.
- **Test-code symptom**: OTP-consume test fails for "wrong code" when the code was technically valid for the other test that just consumed it.
- **Mitigation**: distributed lock around (account × time-window); tests serialise their OTP issuance per window. Or: delta-time their starts so no
  two tests fall in the same window. The choice depends on how much serialisation the fleet can tolerate.

### 3. Per-tenant / per-account rate limits

The SUT throttles requests at a rate that's fine for one user but tripped by N parallel test workers all driving as one user.

- **Test-code symptom**: tests pass solo, fail at higher worker counts with 429 / generic errors that don't match the app's normal failure UI.
- **Mitigation**: distributed token bucket; workers acquire tokens from the bucket at a rate compatible with the limit.

### 4. Shared-row locks on common resources

The SUT serialises writes to a shared row (e.g. the shared demo profile, a singleton config record). Parallel writers contend; one wins, others wait
or fail.

- **Concrete example**: the demo account's profile / history is shared; tests editing it in parallel may step on each other. This is closer to
  `§A-ENV-1` (rapid-POST shared-dyno contention; CURA gap inventory) — confirm whether the contention is row-locking or transport-layer.
- **Mitigation**: distributed lock per shared resource; tests acquire-and-release around the contested operation. Or: partition by test-owned sub-rows
  if the SUT's data model allows.

### 5. Deployment-wide write quotas

The SUT (or its hosting tier) caps writes per day / hour. Tests that create many records cumulatively exhaust the quota even though no single test is
above the limit.

- **Concrete example**: not directly observed; Heroku's eco tier has its own dyno limits but no per-account write quota that the project is aware of.
- **Mitigation**: distributed write counter; once quota approached, defer or skip non-essential tests. Cleanup tests to release quota where possible.

### 6. Per-resource exclusivity (a slot, a calendar, a desk)

The SUT models a resource that can only be held by one user at a time. Parallel tests targeting the same slot collide.

- **Concrete example**: in the worked example (<https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>), the
  `saturation_booking` test intentionally exercises this — different tests for different dates avoid the collision. Adding new appointment tests
  requires the same discipline.
- **Mitigation**: distributed reservation of slots; tests claim their slot from a pool before driving the SUT.

### 7. Eventual-consistency windows

The SUT's read-after-write isn't immediate (replication lag, cache, async indexing). Parallel tests that write-then-read race against the propagation.

- **Test-code symptom**: a test that creates a record then immediately verifies it appears in a list passes alone (the lag is below the test's wait
  budget) but flakes under load (the system is slower under load, lag grows).
- **Mitigation**: distributed coordination that waits _empirically_ for the write to propagate (poll until visible, with a budget); avoid in-process
  fixed sleeps that don't scale.
