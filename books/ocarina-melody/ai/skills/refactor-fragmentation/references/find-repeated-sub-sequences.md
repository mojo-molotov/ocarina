# Find repeated sub-sequences

For each pair (or N-tuple) of scenarios, find the longest common sub-sequence(s). For each:

- Length (steps).
- Occurrences (in how many scenarios).
- Position (pre / post / inline).
- Input divergence (do all occurrences use the same constants, or do values vary?).

Apply the policy threshold:

- **No DRY policy** → surface all, propose nothing.
- **Strict DRY** → propose all with ≥ 2 steps and ≥ 2 occurrences.
- **Balanced** → propose all with ≥ 4 steps and ≥ 3 occurrences (defaults; user can override the numbers).
- **Balanced, refining** → same as Balanced for now, mark the thresholds as revisitable.
