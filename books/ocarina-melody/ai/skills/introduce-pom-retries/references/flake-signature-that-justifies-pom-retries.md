# The flake signature that justifies POM retries

POM retries are not a fix-all. They're appropriate for a narrow signature:

- **Same operation, same inputs**, repeated within a short window (seconds), succeeds intermittently — not deterministically.
- The failure is **observable but transient** — a `TimeoutException`, a `StaleElementReferenceException`, a click that doesn't take effect on first
  try.
- The retry **with the exact same call** succeeds; no input change, no environmental fix needed.
- The flake **is not explained by a known environment artifact** (cross-check against `the gap inventory (environmental section)`). If `§A-ENV-1`
  rapid-POST contention explains it, the fix is environmental, not POM-level.
- The flake **is not explained by a missing wait condition**. If the operation reliably succeeds after adding a `wait_for(...)`, the fix is the wait,
  not a retry loop. _Retries are for when waits don't help_ — the operation needs to be _re-attempted_, not just waited on.

If any of these checks fail, the POM-retry treatment is the wrong tool. The skill surfaces the cross-reference and stops.
