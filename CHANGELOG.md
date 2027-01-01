# Changelog

The versions here are those of the `ocarina` package, which the examples follow. `@ocarina/dashboard` has its own, and [its own changelog](js/packages/dashboard/CHANGELOG.md).

## 1.4.0 (2027-01-01)

- **What was expected and what was seen**: an error raised as `ComparisonError`, or one that inherits from it, takes `expected=` and `actual=`. `data.json` holds both, for the test and for each retried attempt.
- **Dashboard 0.3.4**: a failed test shows what was expected and what was seen side by side. [What changed](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#034)
- **AI example**: the checks that compare two values say them.

### Books

- Melody: a check that compares two values raises `ComparisonError`.
- Symphony: `expected` and `actual` in the manifest.

## 1.3.0 (2027-01-01)

- **A seed replays the random choices**: `--seed` chooses it, and `RunMetadata` takes it as `seed`, so that `data.json` holds it. `get_rng`, from `ocarina.infra.run_seed`, gives each attempt of each test its own generator, whatever the order of the workers. The copies that fill the workers are drawn from the seed too. It replays the choices, not the result: timing and the tested application still vary.
- **Examples**: every random choice comes from that generator, and the run prints its seed. The pages of all three log the submit path they took, and what they picked.

### Books

- Melody: a random dispatcher draws with `get_rng()`.
- Symphony: `--seed`, and `seed` in the manifest.

## 1.2.8 (2027-01-01)

- **The run manifest says what was tested**: `RunMetadata` takes `commit`, the commit of the tests, which `get_suite_commit` reads from git, and `app_version`, the version of the application. Both are in `data.json`. The examples fill them, the second from `APP_VERSION`.
- **AI example**: a booking that gets no confirmation no longer passes as refused. It fails as inconclusive, since CURA has never shown a refusal.
- **AI example**: the check of a missing visit date also passed when the form was never sent. It now waits for the browser to point at the field.
- **AI example**: the login and appointment forms log which submit path they took.
- **AI example**: permissions for Claude Code deny some of what its rules forbid.
- **Coverage**: the summary of the CI says that the Selenium and Playwright adapters are not counted.

### Books

- Melody: the manifest takes the commit of the tests, and a random submit path is logged.
- Symphony: `commit` and `app_version` in the manifest.

## 1.2.7 (2027-01-01)

- **Dashboard 0.3.3**: the numbers of the status filters follow the search and the tags, and a status with no test to show is disabled. The run details of a test are in aligned columns, on a phone too. [What changed](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#033)
- The code of the Python package works as in 1.2.6.
- **Releases**: the dashboard goes out on its own, under its own tag, such as `@ocarina/dashboard@0.3.4`. It no longer needs a new Ocarina.
- **Demos**: drawn again with this dashboard.

### Books

- Melody: nothing changes. It shows how to use Ocarina and the dashboard, and that stays the same.
- Symphony: the version of the dashboard.

## 1.2.6 (2026-12-31)

- **Dashboard 0.3.2**: the list of runs shows every difference with the previous run, and the Back and Forward buttons of the browser close the screenshot viewer. [What changed](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#032)
- The code of the Python package works as in 1.2.5.
- **Demos**: drawn again with this dashboard.

### Books

- Melody: nothing changes. It shows how to use Ocarina and the dashboard, and that stays the same.
- Symphony: the version of the dashboard.

## 1.2.5 (2026-12-31)

- **Dashboard 0.3.1**: one way to write durations in the Graphs view, and a linter for its code. [What changed](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#031)
- The code of the Python package works as in 1.2.4.
- **Releases**: the tools that build the Python package are pinned, and the workflow installs what it published from PyPI and npm.
- **Test report**: the monthly run on the next Python can no longer take the place of the report on the site.

### Books

- Melody: nothing changes. It shows how to use Ocarina and the dashboard, and that stays the same.
- Symphony: how a release is built and checked, what the CI uploads, and the dashboard on Node.js 26 everywhere.

## 1.2.4 (2026-12-31)

- **Dashboard 0.3.0**: it needs Node.js 26, no longer 24. [What changed](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#030)
- The code of the Python package works as in 1.2.3.
- **Examples**: the light CI of `ocarina-example` and `ocarina-with-playwright-example` runs on `feature/**` and `fix/**` branches, no longer on `dev`. Its file is now `branch_ci.yml`.
- **Examples**: every GitHub Action is pinned by its commit.

### Books

- Melody: the dashboard needs Node.js 26.
- Symphony: no more `dev` branch, the new order of a release, and the environments of the Allure report.

## 1.2.3 (2026-12-31)

- **Dashboard 0.2.1**: in the screenshot viewer, the buttons and the screenshot stay in place when the "99% similar" label comes and goes. [What changed](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#021)
- The code of the Python package works as in 1.2.2.
- **To work on Ocarina itself**, `make install` now needs [uv](https://docs.astral.sh/uv/), and installs the same versions as the CI.

### Books

- Melody: when the book turns several pages at once, none of them is blank any more. It waits for them, with a spinner when that takes long, and leaves out those that are too late.
- Symphony: how Ocarina is installed with uv and tested on several processes, and how the Melody converts its images.

## 1.2.2 (2026-12-30)

- **Dashboard 0.2.0**: it keeps 5 runs by default, not 20, with new limits by age and by size, and the screenshots swipe on a phone. [What changed](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#020)
- **README**: a link to what is new in the version.
- The code of the Python package works as in 1.2.1.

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
