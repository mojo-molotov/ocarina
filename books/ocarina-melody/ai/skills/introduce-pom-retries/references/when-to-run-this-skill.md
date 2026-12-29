# When to run this skill

- After a `review-suite-stability` audit surfaces a POM operation flaking with a consistent signature.
- When a test-life budget consistently catches a specific POM operation's flake — the retry could move down a layer for less wasted re-run.
- When a contributor proposes adding retries somewhere — vet against the checklist before merging.
- During flakiness-investigation sessions paired with `analyse-flakiness` / `analyse-fixture-flakiness`.
- After a SUT change that introduced new transient behaviour.
