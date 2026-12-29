# Dispatch — which skill follows

- `stale behaviour-claim` → `empiricism` / `write-a-probe` to re-verify the SUT claim.
- `gap-test may flip` → `update-frd-and-tests` (reframe the intentional-fail; never silently green).
- `coverage gap opens` → `extend-coverage`.
- the change **orphaned** a node (nothing depends on it any more) → `review-dead-code`.
- the change **caused a red** → `diagnose-root-cause` (deterministic) / `diagnose-flake-root-cause` (intermittent) — the backward dual.
- the entry came from a `diagnose-*` shared-component cause → this skill **is** the continuation: it scopes how far that root cause contaminates.
- the change is structural (tests move across the hierarchy) → `pr-report` carries the hierarchy slice into the PR.
- the change landed on a non-compartmentalised literal → `review-compartmentalisation-leaks`.
