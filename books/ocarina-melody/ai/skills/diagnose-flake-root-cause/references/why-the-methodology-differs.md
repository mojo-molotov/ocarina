# Why the methodology differs — read this first

| Dimension               | `diagnose-root-cause` (deterministic)           | `diagnose-flake-root-cause` (intermittent)                           |
| ----------------------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| The failure             | reproducible — fails every run                  | intermittent — red some runs, green others                           |
| What counts as evidence | this run's concrete state, re-derived           | the **failure rate** across many runs — one run proves nothing       |
| Reproduce by            | re-running once                                 | **raising the rate** — replay × stress (workers, ordering)           |
| Isolate by              | the synthetic→real ladder, narrowing to one act | **correlation** — which covariate predicts the red                   |
| Where the cause lives   | the test logic or the SUT, at the failing act   | the **execution environment** — concurrency, ordering, timing, state |
| Confirmed by            | one probe, 5/5 exact-target                     | the rate moved as predicted — "8/20 under stress X, 0/20 without"    |
| The diagram's root      | a single symptom                                | a **trigger condition** ("when workers ≥ 3 and B precedes A")        |

If Step 0 shows the failure is actually deterministic, **stop and switch to `diagnose-root-cause`**. The reverse handoff is in that skill's Step 0.
