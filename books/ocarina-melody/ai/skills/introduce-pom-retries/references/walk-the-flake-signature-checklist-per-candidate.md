# Walk the flake signature checklist per candidate

For each method, walk the five-question signature:

- Same operation, same inputs, intermittent failure?
- Failure observable but transient (`TimeoutException` / `StaleElementReferenceException` / silent no-op)?
- Retry with the exact same call succeeds?
- Not explained by `the gap inventory (environmental section)`?
- Not solvable by adding a wait condition instead?

If all five → candidate. If any one fails → not a POM-retry case; surface the cross-reference to the better tool (environment fix, wait condition,
test redesign).
