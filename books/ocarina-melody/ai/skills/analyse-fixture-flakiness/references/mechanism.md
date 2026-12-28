# The mechanism

Two motions, used together:

- **Instrumentation** — add log calls at the boundary (entry/exit of each setup step, entry/exit of each teardown step, plus a state dump:
  `driver.current_url`, `driver.get_cookies()`, `driver.title`). Temporary. Removed at the end.
- **Stress** — run the suite under conditions that **amplify** boundary flakes: high replay count, `--workers` saturation (more workers than tests
  cleanly), back-to-back rapid runs (no dyno cool-down).

With both in place, the logs let you draw a timeline per worker: _driver picked up → warm-up done → login → test ran → teardown started → driver
returned_. Gaps, repeats, or wrong-order entries are the flakes.
