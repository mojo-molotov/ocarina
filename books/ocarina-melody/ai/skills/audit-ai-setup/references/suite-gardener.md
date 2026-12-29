# The suite checker

`python scripts/suite_gardener.py --root <suite> [--strict] [--format text|json]`. Standard library only. With `--strict`, the exit code is 1 when
there are findings.

| Rule                                                         | What it finds                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `DEAD_POM`, `DEAD_CONNECTOR`, `DEAD_FRAGMENT`, `DEAD_HELPER` | Code that no test reaches, even through other code. `src/incubator/` is left alone    |
| `DOM_TAMPERING`                                              | A script that removes what protects a form                                            |
| `BARE_ASSERTION_ERROR`                                       | A page object that raises `AssertionError`                                            |
| `TRANSIENT_GAP_TEST`                                         | A gap test that ends with an error that is retried, or without a name                 |
| `WRONG_VALUE_RETRIED`                                        | A page object that compares a result, then raises an error that is retried            |
| `HARDCODED_CONSTANT_DRIFT`                                   | A text of 8 characters or more, typed again although it has a constant                |
| `LOCAL_PATH_LEAK`                                            | A path of somebody's machine in a tracked file                                        |
| `STRATEGY_DRIFT`                                             | Sections out of order, a title twice in section 7, a test name that does not exist    |
| `GAP_REFS_DRIFT`                                             | A reference to a gap that is retracted or unknown                                     |
| `CI_ARTIFACT_LOST`                                           | Logs, screenshots or reports that the CI does not upload, or whose absence it ignores |
| `SECRET_ON_SCREENSHOT`                                       | A key, token or secret typed in a page, and a screenshot that does not hide it        |
| `CI_PRECOMMIT_DRIFT`                                         | A CI with its own copy of the lint commands                                           |
| `UNADAPTED_TESTSUITE_IMPORT`                                 | A campaign with the framework's `TestSuite` instead of the project's                  |
| `WATCHER_BURST_4`                                            | Four screenshots for each report of a watcher                                         |
| `SEL_IMPLICIT_WAIT_MIX`, `SEL_SUPPRESSED_FULL_TIMEOUT`       | Selenium waits that lose the whole timeout                                            |
| `PW_MKDTEMP_LEAK`, `PW_UNSAFE_FILE_URI`                      | Downloads that stay on the disk, file addresses that break on Windows                 |

## Its limits

- It follows names, not types. A function called through something else than its import can count for another one with the same name.
- A strategy document may describe its tests with sentences. The missing tests are reported only when most of the exact names are there.
- For a gap test, it looks at the last `act` of each scenario. An error raised by a function outside the page object is not followed.
- `WRONG_VALUE_RETRIED` does not see a raw driver timeout, nor an error raised in an `except`. Read those by hand: a timeout is retried, unless the
  page object then looks at the screen and sees the fault.

- `SECRET_ON_SCREENSHOT` recognises a secret by the key given to `get_value` (`key`, `token`, `secret`). It does not look at videos or traces.

## Zero findings is not a proof

The checker knows some faults, not all, and a `Fix:` is advice. Its first advice for `BARE_ASSERTION_ERROR` was wrong: followed to the letter, it made
wrong results retryable, and the checker then said that all was well. So, for each fix:

- write what the check did before and does now: its error, and whether that error is retried;
- when the way of failing changed, inject a wrong value once on a throwaway copy, and see the test go red; then a missing element once, and see it
  warn and end green;
- if a `Fix:` makes the suite see less, do not apply it: report it.

## Accept one finding

On the line itself, with a reason:

```python
raise AssertionError(message)  # suite-gardener: ignore BARE_ASSERTION_ERROR - required by the plugin
```

## In the pre-commit hooks

Copy the script into the suite, for example in `tools/`, then add:

```yaml
- repo: local
  hooks:
    - id: suite-gardener
      name: suite gardener
      entry: python tools/suite_gardener.py --strict
      language: system
      pass_filenames: false
```

The CI runs the same hooks, so there is nothing to add there. Fix or accept the existing findings first.
