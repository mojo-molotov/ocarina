---
title: "04.02 — Cram tests (prysk)"
description: "Ocarina's CLI tests in cram format: .t files describing shell commands and their expected output, run through prysk."
weight: 2
date: 2026-05-20
series: ["internal-tests"]
series_order: 2
---

# 04.02&nbsp;—&nbsp;Cram tests (`prysk`)

> CLI tests in _cram_ format: a `.t` file contains shell commands and their expected output. Tool: `prysk` (modern rewrite of `cram`).

## `.t` file

```
Valid args produce a deterministic parsed config

  $ touch driver
  $ "$PYTHON" "$TESTDIR/_demo_cli.py" --browser firefox --driver-path driver --workers 3 --wait-timeout 20 --logger terminal
  browser=firefox
  driver_path=driver
  headless=True
  workers=3
  wait_timeout=20
  logger=terminal
  only=()
  exclude=()
  tag=()
```

- First line: title (comment for the human).
- Blank line.
- Lines starting with ` $`: shell command run.
- Following lines (indent 2): expected output.

Actual output differs → test fails.

## `_demo_cli.py`

```python
# tests/cram/_demo_cli.py
from ocarina.opinionated.cli.selenium.cli_store_singleton import (
    SeleniumCliStoreSingleton as CliStoreSingleton,
)
from ocarina.opinionated.cli.selenium.create_cli_store import (
    create_selenium_linux_cli_store,
)


def main() -> None:
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", newline="\n")

    CliStoreSingleton().push(create_selenium_linux_cli_store())
    store = CliStoreSingleton()
    print(f"browser={store.get('browser')}")
    print(f"driver_path={store.get('driver_path')}")
    # ... headless, workers, wait_timeout, logger, only, exclude, tag
```

This tiny program prints the contents of the store, always in the same order. Cram only has to compare, line by line. The Linux version of the CLI is forced: the browsers on offer change from one system to another, and the tests would change with them.

## `.t` files

| File                         | Verifies                                                          |
| ---------------------------- | ----------------------------------------------------------------- |
| `cli_happy_path.t`           | A valid combination produces the right output                     |
| `cli_defaults.t`             | Defaults are parsed correctly                                     |
| `cli_help.t`                 | `--help` lists the _n_ flags                                      |
| `cli_invalid_browser.t`      | `--browser=banana` raises cleanly                                 |
| `cli_invalid_wait_timeout.t` | `--wait-timeout=0` raises (`is_not_zero`)                         |
| `cli_missing_driver_path.t`  | `--browser=chrome` without `--driver-path` raises                 |
| `cli_not_headless_flag.t`    | `--not-headless` inverts the default (stored as `headless=False`) |
| `cli_only_flag.t`            | `--only id1 id2` parses a list                                    |
| `cli_exclude_flag.t`         | `--exclude id1 id2` parses a list                                 |
| `cli_only_exclude_mutex.t`   | `--only` and `--exclude` together raises                          |
| `cli_tag_flag.t`             | `--tag` takes several tags, and combines with `--only`            |

## `cli_help.t`

```
CLI --help lists every declared flag

Pipe through grep to stay resilient to unrelated wording changes in argparse's
help output. Sorted unique output → alphabetical by first-differing character.

  $ "$PYTHON" "$TESTDIR/_demo_cli.py" --help 2>&1 | grep -o -- '--\(driver-path\|profile-path\|browser\|not-headless\|workers\|logger\|wait-timeout\|dont-force-delete-tmp-dirs\|only\|exclude\|tag\)' | sort -u
  --browser
  --dont-force-delete-tmp-dirs
  --driver-path
  --exclude
  --logger
  --not-headless
  --only
  --profile-path
  --tag
  --wait-timeout
  --workers
```

We don't test `--help`'s **full output** (it shifts with argparse versions), just that the listed flags appear at **minimum**. `grep` each flag, then `sort -u`. Missing flag → output differs, test fails.

We test what matters, nothing more.

## The Playwright `.t` files

The Playwright launcher has its own CLI (`PlaywrightCliStoreSingleton`), hence its own cram runner: `_demo_pw_cli.py`, which prints the Playwright store instead of the Selenium one.

```python
# tests/cram/_demo_pw_cli.py
from ocarina.opinionated.cli.playwright.cli_store_singleton import (
    PlaywrightCliStoreSingleton as CliStoreSingleton,
)
from ocarina.opinionated.cli.playwright.create_cli_store import create_playwright_cli_store

CliStoreSingleton().push(create_playwright_cli_store())
store = CliStoreSingleton()
for key in ("browser", "profile_path", "headless", "workers", "wait_timeout",
            "logger", "video_dir", "trace_dir", "only", "exclude", "tag"):
    print(f"{key}={store.get(key)}")
```

Six dedicated `.t` files, mirroring the Selenium surface by **dropping** `--driver-path` (Playwright ships its own browsers directly) and **adding** `--video-dir` /&nbsp;`--trace-dir`:

| File                            | Checks                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `pw_cli_defaults.t`             | Playwright defaults parsed (`workers=5`, `wait_timeout=10`, `video_dir=None`)            |
| `pw_cli_help.t`                 | `--help` lists the flags: **no** `--driver-path`, but `--video-dir` /&nbsp;`--trace-dir` |
| `pw_cli_invalid_browser.t`      | `--browser=banana` raises (only `chromium`/`firefox`/`webkit` are valid)                 |
| `pw_cli_invalid_wait_timeout.t` | `--wait-timeout=0` raises                                                                |
| `pw_cli_only_exclude_mutex.t`   | `--only` and `--exclude` together raises                                                 |
| `pw_cli_tag_flag.t`             | `--tag` takes several tags                                                               |

Same philosophy as the Selenium side: `grep` the flags, `sort -u`, never test argparse's full output. The CLI is a user surface, so cram is the natural tool, whatever the backend.

## `Makefile`

```makefile
.PHONY: cram-test
cram-test:
ifeq ($(OS),Windows_NT)
	@echo "N A P O L E O N  D I S A P P R O V E S  W I N D O W S"
else
	@echo "Running cram tests..."
	PYTHON="$(CURDIR)/.venv/bin/python" $(RUN) prysk tests/cram/
endif
```

1. **Skip on Windows**. Prysk doesn't have the same shell support on Windows; Napoleon told the author to skip cleanly instead of fighting it.
2. **`PYTHON` injected**: Prysk substitutes `$PYTHON` in `.t` files with the venv Python's path.
3. **`prysk tests/cram/`**: runs every `.t` in the folder.

## Why cram rather than pytest for the CLI

| Cram                                         | pytest                                                         |
| -------------------------------------------- | -------------------------------------------------------------- |
| Test = shell command + expected output (1-1) | Test = Python code calling, capturing stdout/stderr, asserting |
| Readable by non-Python folks                 | Requires understanding Python                                  |
| Naturally captures stderr too                | `capsys` to configure                                          |
| No mocks to set up                           | Often mocks                                                    |
| Readable failure (line-by-line diff)         | More noise                                                     |

The CLI is a _user interface_, not Python code. Cram is the natural tool&nbsp;—&nbsp;the most appropriate "system test" here.

## `make test`

```makefile
.PHONY: test
test: cram-test
	@echo "Running tests..."
	$(RUN) pytest --alluredir=$(ALLURE_RESULTS) -vv --hypothesis-show-statistics -n auto --maxprocesses 4 --dist loadfile
```

→ `make test` chains:

1. `cram-test` (the `.t`s).
2. `pytest` with Allure output + `--hypothesis-show-statistics`.

If the cram tests fail, `pytest` doesn't run. And if `pytest` fails, `make test` fails too, and so does CI.

That last sentence sounds obvious, yet it was false for a long time. The command read `-pytest`, and that little dash tells Make to ignore errors. So CI reported a success whatever `pytest` said, and a test failed on Windows without anybody noticing. Hence a habit worth taking: once you have written a check, break something on purpose to make sure that it can fail.
