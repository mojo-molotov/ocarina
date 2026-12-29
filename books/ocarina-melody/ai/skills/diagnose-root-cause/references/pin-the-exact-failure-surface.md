# Pin the exact failure surface

From the run's logs / report (`pick-logs`, `pick-reports`, `review-report`), state with no ambiguity:

| Dimension      | What to pin                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Test**       | the exact test, campaign, suite                                                                                      |
| **Step**       | which `act` in which `drive_page` — the _terminal_ failing act, not the test as a whole                              |
| **Exception**  | the exact class + message — `TimeoutException`, `AssertionError`, a dedicated error, a Selenium `WebDriverException` |
| **Browser**    | which browser(s); does it pass elsewhere? — that is Step 6                                                           |
| **Since when** | first red run vs always-red; a regression has a "last good" commit / deploy                                          |

A failure you cannot pin to one act is not ready for RCA — narrow it first.
