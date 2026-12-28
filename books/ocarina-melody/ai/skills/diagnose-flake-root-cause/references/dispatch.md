# Dispatch — which skill follows

- Proved deterministic at Step 0 → `diagnose-root-cause`.
- The chosen experiment → `analyse-flakiness` / `analyse-fixture-flakiness` / `analyse-watcher-flakiness` / `analyse-screenshot-flakiness`.
- Confirmation needs an N-attempt probe → `write-a-probe` (Template B — determinism probe).
- A shared SUT-side scarcity is implicated → `understand-sut-constraints`.
- The fix is a retry that must stay honest → `introduce-pom-retries` (the two-test split keeps the flake demonstrated, not buried).
- Finding is user-facing (an intermittent SUT defect) → `update-frd-and-tests`.
- Root cause sits in a shared component (a fragment, a POM method, the drivers pool) → `assess-impact` to scope which other tests share the flake's
  surface — the forward walk from this backward one.
