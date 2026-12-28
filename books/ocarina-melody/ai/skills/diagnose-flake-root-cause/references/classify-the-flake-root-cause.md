# Classify the flake root cause — five buckets

| Bucket                           | Means                                                                            | Lands in                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Concurrency / ordering**       | shared state, a race, worker / pool contention, an order dependency              | gap inventory (env section); fix the isolation, or `understand-sut-constraints` |
| **Timing window**                | a wait usually-but-not-always enough — hydration, animation, redirect race       | the fix is the right wait condition, not a longer timeout; cite the `analyse-*` |
| **Environmental nondeterminism** | SUT load, cold start, shared dyno, network — outside the test                    | gap inventory (env section); `question-state`; no test-code change              |
| **Intermittent SUT defect**      | the app itself is non-deterministic — a real bug                                 | gap inventory + FRD known-bugs; the test stays as a red-sometimes signal        |
| **Transient-classification gap** | a genuinely-transient error is classed non-transient; the budget would absorb it | a deliberate `src/lib/errors.py` change, per `analyse-flakiness`                |

A flake can land in two buckets — record both; don't force one.
