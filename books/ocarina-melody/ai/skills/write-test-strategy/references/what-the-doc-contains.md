# What the doc contains

| §   | Section                                 | Where the content comes from                                                                      |
| --- | --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | Scope                                   | FRD scope section / project README; user input for "out of scope"                                 |
| 2   | Test objectives                         | FRD goals + the project's gap-handling discipline                                                 |
| 3   | Test types                              | The ISTQB-flavoured taxonomy below — refined per project                                          |
| 4   | Interaction path coverage (dispatchers) | POM `_*_dispatchers: dict[str, Effect]` — list only if present                                    |
| 5   | Coverage                                | Every `create_selenium_test(...)` in `tests/scenarios/**` + every dataset case                    |
| 6   | Suite and campaign organisation         | `tests/cycles/<cycle>.py` — the `TestCycle(smoke_tests_campaigns=..., campaigns=...)` graph       |
| 7   | Pass / fail criteria                    | Categorical: green / intentional reds / cross-browser reds / environmental flakes. **No totals.** |
| 8   | Known gaps                              | FRD's known-bugs section joined with the project's gap inventory                                  |
| 9   | CI execution matrix                     | The e2e CI workflow file — browsers, fail-fast policy, artifact names                             |
