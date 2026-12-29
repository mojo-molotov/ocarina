# Changelog

One version for the `ocarina` package, the `@ocarina` npm packages and the examples.

## Unreleased

- **Retries are visible.** The report keeps each failed attempt with its error, its times and the end of its log. The summary counts the retried and flaky tests, and tells a browser crash from an unstable test.
- **Start, end and duration** of each test in the reports.
- **Run manifest**: `generate_run_manifest` writes one JSON file per run, with its tests, copies, attempts, their full logs, warnings, screenshots, what the watchers saw, and what each step of each attempt said.
- **Event log**: `EventLogger` writes one JSON line per event, around any logger.
- **Tags**: `tags` on tests, suites and campaigns, and `--tag` to run only some of them.
- **Dashboard**: `@ocarina/dashboard`, a static site of your runs, and `generate_dashboard` to call it from Python.
- The two books and the three examples now live in this repository.

### Books

- Melody: TODO
- Symphony: two new pages, on the attempts of a test and on the way from a run to the dashboard. Every chapter was checked again against the code, in both languages.
