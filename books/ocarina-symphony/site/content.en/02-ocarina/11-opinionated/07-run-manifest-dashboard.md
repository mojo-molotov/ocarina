---
title: "02.11.07 — From the run to the dashboard"
description: "Tell a whole run in one JSON file with generate_run_manifest, turn it into a site with generate_dashboard, and what to hide before you publish it."
weight: 7
date: 2026-12-29
series: ["opinionated"]
series_order: 7
tags: ["ocarina"]
---

# 02.11.07&nbsp;—&nbsp;From the run to the dashboard

> Source files: [`run_manifest.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/opinionated/plugins/reports/run_manifest.py), [`dashboard.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/opinionated/plugins/reports/dashboard.py), [`run_id.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/opinionated/infra/run_id.py) and [`js/packages/dashboard/`](https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard)
>
> Added in `1.2.0`.

Last night's run failed, and you want to know why. The JSON tells you which test went down. The screenshots are in one folder, under random names. The logs are in another. And if yesterday's run is still there, you have to compare dates to tell which file belongs to which run.

All the information exists, but nothing ties it together. That's the job of the **manifest**: a single JSON file that tells the whole run. The **dashboard** then turns it into a site that the whole team can read.

```
  RecordedResult ───────┐
                        ├─► generate_run_manifest ─► <run_id>.json
  EventLogger ─► events ┘                                 │
                                                          ▼
                                                 generate_dashboard ─► the site
```

## Naming the run

It all starts with an id, created **only once** at startup. It begins with the date in UTC, so runs sort themselves in order, and it ends with random characters, so two runs started in the same second don't get mixed up.

```python
RUN_ID: Final[str] = create_run_id()   # 20261229T101259Z-08fc1647
EVENTS_FILE: Final[Path] = Path.cwd() / ".reports" / "events" / f"{RUN_ID}.jsonl"
EVENTS: Final[EventsLog] = EventsLog(EVENTS_FILE)


def create_recording_logger(mode: SupportedLogger) -> ILogger:
    return EventLogger(create_matching_logger(mode), events=EVENTS)
```

`create_recording_logger` then replaces `create_matching_logger` in the project's `TestSuite` adapter. From there on, each log line is recorded with its test, its attempt and its step (see [`04-loggers.md`](04-loggers.md)).

## Writing the manifest, then the site

Plugins all run at once. But the dashboard reads the manifest, so the manifest has to be written first. Put both in the same function, and give that function to `run_plugins`:

```python
def _describe_run(results: TestCycleResults) -> None:
    manifests = Path.cwd() / ".reports" / "runs"
    generate_run_manifest(
        results=results,
        run=RunMetadata(
            run_id=RUN_ID,
            adapter="selenium",
            browser=get_browser(),
            workers=get_max_workers(),
            commit=get_suite_commit(),
            app_version=os.environ.get("APP_VERSION"),
            seed=get_run_seed(),
        ),
        events=EVENTS.events,
        output_dir=manifests,
        logger=create_matching_logger("terminal"),
    )
    generate_dashboard(          # after it, since it reads the manifest
        manifests_dir=manifests,
        output_dir=Path.cwd() / ".reports" / "dashboard",
        logger=create_matching_logger("terminal"),
    )


run_plugins(
    lambda: generate_docx_proof(...),
    lambda: generate_json_results(...),
    lambda: _describe_run(results),
    exceptions_logger=...,
)
```

## What the manifest holds

Here is how it starts, for a real run of `ocarina-example`:

```json
{
  "schema_version": 1,
  "run": {
    "run_id": "20261229T101259Z-08fc1647",
    "started_at": "2026-12-29T10:13:03.206190+00:00",
    "finished_at": "2026-12-29T10:21:45.344925+00:00",
    "duration_s": 522.139,
    "adapter": "selenium",
    "browser": "firefox",
    "workers": 3,
    ...
  },
  "summary": { "passed": 47, "failed": 0, "skipped": 0, "retried": 1, "flaky": 1 },
  "campaigns": [ ... ]
}
```

`seed` replays the random choices of the run, with `--seed`: which tests were copied, and everything a scenario or a page object draws with `get_rng()` (`ocarina.infra.run_seed`). Each attempt of each test has its own generator, so the order of the workers changes nothing. Keep the same `--workers` and the same selection of tests. The choices come back, not necessarily the result: timing and the tested application still vary.

`commit` is the commit of the tests, which `get_suite_commit` reads from git, with `-dirty` after it when a change is not committed. `app_version` is the version of the application that is tested: only you can know it. Each is `null` when unknown.

Then come the campaigns, their suites and their tests. For each test you get its result and its tags, but also everything it takes to understand a failure:

| Field               | What it tells                                                           | Where it comes from |
| ------------------- | ----------------------------------------------------------------------- | ------------------- |
| `retries`           | Every attempt that failed and was retried, with its error and its cause | The attempts        |
| `attempt_logs`      | The full log of every attempt                                           | The log files       |
| `log`               | What each step said, attempt after attempt                              | `EventLogger`       |
| `warnings`          | The warnings, which a passing test would make you forget                | `EventLogger`       |
| `screenshots`       | The screenshots, with the step they were taken at                       | `EventLogger`       |
| `watcher_emissions` | What the watchers saw, and their screenshots                            | `EventLogger`       |

A check that compares two values can keep them apart from its message: raise `ComparisonError` (`ocarina.custom_errors.test_framework.comparison`), or an error that inherits from it, with `expected=` and `actual=`. The test, and each retried attempt, then has `expected` and `actual`, and the dashboard shows them side by side. They are `null` for any other error.

Two things to know before using it in a script:

- **What isn't known is `null`, never `0`.** Without `EventLogger`, `screenshots` is `null`: there is no way to know. An empty list means that no screenshot was taken. The difference matters, because a chart that takes `null` for zero tells a story that never happened.
- **Paths start from the manifest's own folder.** So you can move the whole `.reports` folder without breaking anything, as long as the screenshots move with it.

A second file, `latest.json`, points to the last manifest written. A script doesn't have to work out which one is the most recent.

## The dashboard

`@ocarina/dashboard` is a Node.js tool, and [three demos](https://mojo-molotov.github.io/ocarina/demos/) show what it makes of a run. Ocarina itself stays in Python and doesn't need it: if the dashboard isn't installed, `generate_dashboard` logs a warning and the run goes on. Same thing if the dashboard crashes. A report never makes the tests fail.

You install it with `npm install --save-dev @ocarina/dashboard`, and it needs Node.js 26. `generate_dashboard` only runs the version installed in the project, in `node_modules`. It never goes looking for one on the Internet during a run.

```python
def generate_dashboard(
    *,
    manifests_dir: Path,
    output_dir: Path,
    logger: ILogger,
    options: Sequence[str] = (),
    command: Sequence[str] | None = None,
    timeout: float = 300,
) -> None: ...
```

The site needs no server: open its `index.html`, and you see the results, the screenshots, the flaky tests, the browsers that crashed and the warnings. Build it again into the same folder after the next run, and the previous runs stay there. It keeps five by default, and remembers the limits you give it.

`options` passes these settings on to the dashboard:

| Option             | Effect                                                          |
| ------------------ | --------------------------------------------------------------- |
| `--keep <n>`       | How many runs to keep, or `all`                                 |
| `--keep-days <n>`  | Also removes the runs older than `n` days, except the latest    |
| `--keep-mb <n>`    | Also removes the oldest runs, until the site is at most `n` MB  |
| `--theme <file>`   | The title, the colors and the fonts, in a JSON file             |
| `--note <text>`    | A sentence at the top of every page                             |
| `--no-copy-badges` | Leaves `[COPY 1]` in the names, instead of an icon and a number |

## Before you publish the site

**Whatever is in the run ends up in the site**: every screenshot, and the full logs of every attempt. On a public repository, that means anyone can read them. Three things to check.

**The screenshots.** An API key typed in a field shows in clear text on the image. Playwright knows how to mask a field:

```python
_FIELDS_TO_MASK = "#otp-api-key, #enter-api-key"

page.screenshot(
    path=path,
    full_page=full_page,
    mask=[page.locator(_FIELDS_TO_MASK)],
)
```

Selenium doesn't. So `ocarina-example` blacks the field out right before the shot, then gives it its look back. If the field couldn't be blacked out, there is no shot at all (see [`screenshotter.py`](https://github.com/mojo-molotov/ocarina/blob/main/examples/ocarina-example/src/lib/ext/ocarina/adapters/selenium/screenshotter.py)).

Either way, mask the full-page shot **and** the plain one. Ocarina falls back to the second when the first fails, and that's where the secret would slip through.

**The messages.** A `logger.info(f"Logging in with {password}")` ends up in the manifest, then in the site. No mask will catch that one.

**The paths.** A Python traceback contains the full path of the files, and often the name of the account: `/Users/igor/projects/…`. In CI, that name tells nobody anything. From your own machine, think before you publish.

As for the publishing itself, [`pages.yml`](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/examples/pages.yml) is a ready-made GitHub Actions workflow. It publishes the site even when tests failed, since that's precisely when you need it.

GitHub replaces the whole site each time it is published, so the previous runs have to be kept somewhere else. The workflow keeps them on a branch of their own, `dashboard-history`. That branch has a single commit, replaced after each run: a run that leaves the dashboard leaves the branch too.
