# Correlate: the covariate that predicts the red picks the instrument

Find the covariate the failure tracks. That correlation is both the hypothesis and the routing decision:

| The red correlates with…                         | Hypothesis                                  | Route to                                       |
| ------------------------------------------------ | ------------------------------------------- | ---------------------------------------------- |
| dying under retries, a specific exception class  | the transient-error classifier is mis-set   | `analyse-flakiness`                            |
| first action / worker / order / a neighbour test | the setup/teardown boundary leaks or wedges | `analyse-fixture-flakiness`                    |
| a watcher being attached                         | the concurrent-observer surface             | `analyse-watcher-flakiness`                    |
| a visible overlay in some screenshots            | an intermittent overlay covers the target   | `analyse-screenshot-flakiness`                 |
| nothing in the table — only SUT load / time      | environmental nondeterminism, SUT-side      | `understand-sut-constraints`, `question-state` |

If the red correlates with **nothing** — the rate is flat across every covariate — that itself is a finding: suspect an intermittent SUT defect, or a
timing window finer than the covariates you captured; widen the table before concluding.
