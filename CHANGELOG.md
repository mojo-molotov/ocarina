# Changelog

The versions here are those of the `ocarina` package, which the examples follow. `@ocarina/dashboard` has its own.

## Unreleased

- **Dashboard, breaking**: it keeps 5 runs by default, not 20. The next build of a site without `--keep` removes the others: pass `--keep 20` to keep them.
- **Dashboard**: `--keep-days` also removes the runs that are too old, `--keep-mb` keeps the site under a size, `--keep all` removes none, the site remembers these limits, and each build says how many runs it removed.
- **Dashboard**: the note on similar screenshots uses the singular when there is only one (“1 of 2 screenshots is identical”). Once open, the list of passed tests says “Hide”, with an arrow, like the other parts that fold. The suites of the campaigns view and the slowest tests get this arrow too.
- **Dashboard on GitHub Pages**: the example workflow keeps the previous runs on a branch, `dashboard-history`, and no longer in a cache that goes away after 7 days.

### Books

- Melody: how many runs the dashboard keeps.
- Symphony: the front page of the site, what a release writes in this book, and how long the dashboard keeps the runs.

## 1.2.1 (2026-12-29)

- **Dashboard on GitHub Pages**: the example workflow lost the previous runs as soon as a test failed. It keeps them now.
- **README**: links to the dashboard demos, and to the page that gathers both books.
- The code of the Python package is that of 1.2.0.

### Books

- Melody: a link to the dashboard demos.
- Symphony: a link to the dashboard demos.
- Their [front page](https://mojo-molotov.github.io/ocarina/) looks like the one above it, and has an `ai-catalog.json` for agents.

## 1.2.0 (2026-12-29)

- **Retries are visible.** The report keeps each failed attempt with its error, its times and the end of its log. The summary counts the retried and flaky tests, and tells a browser crash from an unstable test.
- **Start, end and duration** of each test in the reports.
- **Run manifest**: `generate_run_manifest` writes one JSON file per run, with its tests, copies, attempts, their full logs, warnings, screenshots, what the watchers saw, and what each step of each attempt said.
- **Event log**: `EventLogger` writes one JSON line per event, around any logger.
- **Tags**: `tags` on tests, suites and campaigns, and `--tag` to run only some of them.
- **Dashboard**: `@ocarina/dashboard` 0.1.0, a static site of your runs, and `generate_dashboard` to call it from Python.
- The two books and the three examples now live in this repository.

### Books

- Melody: tags, the run manifest and the dashboard in "First steps", and tests that pass only after a retry in "First real-world hurdles". "Using Ocarina with AI" is rewritten. The skills are shorter, some of their checks are now scripts, and other agents than Claude Code can use them. The site turns its pages like a real book, and the PDFs print full addresses.
- Symphony: two new pages, on the attempts of a test and on the way from a run to the dashboard. Every chapter was checked again against the code, in both languages.
