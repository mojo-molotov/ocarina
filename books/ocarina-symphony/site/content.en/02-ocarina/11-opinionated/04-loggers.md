---
title: "02.11.04 — Loggers: terminal, files, silence and events"
description: "The loggers that ship with Ocarina: PrintLogger, FileLogger, PrintAndFileLogger, MutedLogger, and EventLogger, which records everything the others say."
weight: 4
date: 2026-05-20
series: ["opinionated"]
series_order: 4
tags: ["ocarina"]
---

# 02.11.04&nbsp;—&nbsp;Loggers: terminal, files, silence and events

> Source folder: [`src/ocarina/opinionated/loggers/`](https://github.com/mojo-molotov/ocarina/tree/main/src/ocarina/opinionated/loggers)
>
> `PrintLogger` writes to the terminal, `FileLogger` to files, `PrintAndFileLogger` to both, and `MutedLogger` nowhere. `create_matching_logger` picks one of the four. A fifth one, `EventLogger`, goes on top of any of them to keep a trace that a program can use.

## `create_matching_logger`

```python
LOGGERS_CHOICES: list[SupportedLogger] = ["mute", "terminal", "file", "terminal+file"]

def create_matching_logger(
    logger_mode: SupportedLogger,
    base_dir: Path = _DEFAULT_LOG_DIR,
) -> ILogger:
    dispatchers: dict[SupportedLogger, Thunk[ILogger]] = {
        "mute": lambda: MutedLogger(),
        "terminal": lambda: PrintLogger().set_prefix(_terminal_prefix),
        "file": lambda: FileLogger(base_dir=base_dir).set_prefix(_file_prefix),
        "terminal+file": lambda: PrintAndFileLogger(
            PrintLogger().set_prefix(_terminal_prefix),
            FileLogger(
                base_dir=base_dir,
                with_flush_effect=False,
                with_fallback_on_print_logger_when_no_taxonomy_effect=False,
            ).set_prefix(_file_prefix),
        ),
    }
    return dispatchers[logger_mode]()
```

This is what `--logger` picks from, with `terminal+file` as the default. In the terminal, each line carries the date and the name of the thread, because several tests write there at once. In a file, the date is enough: it belongs to a single test.

Logs land in `.ocarina_logs/`, at the root of the project. If the folder already exists, yesterday's for instance, Ocarina leaves it alone and creates a new one next to it, such as `.ocarina_logs_1a2b3c4d/`. `get_default_log_dir()` returns the folder of the current run. By convention, they are all in the `.gitignore`.

## `PrintLogger`

```python
class PrintLogger(ILogger):
    def __init__(self) -> None:
        self._prefix_thunk: Thunk[str] = lambda: ""
        self._domain_taxonomy: tuple[str, ...] = ("",)

    def set_prefix(self, prefix_thunk: Thunk[str]) -> Self:
        self._prefix_thunk = prefix_thunk
        return self

    def set_domain_taxonomy(self, taxonomy: tuple[str, ...]) -> Self:
        self._domain_taxonomy = taxonomy
        return self

    def raw(self, *args, stream=None, **kwargs) -> None:
        if stream is None:
            stream = sys.stdout
        print(*args, file=stream, **kwargs)

    def info(self, msg, *args, exc=None, **kwargs):
        self._print_log("ℹ️ ", msg, *args, exc=exc, stream=sys.stdout)
    # ... id. for critical / error / warning / debug / success / test_name ...
```

- **State**: `_prefix_thunk` (Thunk) + `_domain_taxonomy` (tuple).
- **Output**: `sys.stderr` for `critical` and `error`, `sys.stdout` for everything else.
- **Format**: `<prefix> <emoji> <taxonomy> — <message>`. Each level has its emoji: 💥 `critical`, 🛑 `error`, ⚠️ `warning`, ℹ️ `info`, 🐞 `debug`, 🧪 `test_name` and ✅ `success`.
- **`cleanup()`**: no-op.

## `FileLogger`

```python
@final
class FileLogger(PrintLogger):
    def __init__(
        self, *,
        base_dir: Path,
        with_flush_effect: bool = True,
        with_fallback_on_print_logger_when_no_taxonomy_effect: bool = True,
    ) -> None:
        self._base_dir = base_dir
        self._with_flush_effect = with_flush_effect
        self._with_fallback_on_print_logger_when_no_taxonomy_effect = (
            with_fallback_on_print_logger_when_no_taxonomy_effect
        )
        super().__init__()

    @property
    def _log_file_path(self) -> Path:
        if len(self._domain_taxonomy) == 1:
            folder_path = self._base_dir
            file_name = f"{self._domain_taxonomy[0]}.log"
        else:
            folder_path = self._base_dir.joinpath(*self._domain_taxonomy[:-1])
            file_name = f"{self._domain_taxonomy[-1]}.log"
        folder_path.mkdir(parents=True, exist_ok=True)
        return folder_path / file_name
```

| Taxonomy                                               | Folder                           | File                                 |
| ------------------------------------------------------ | -------------------------------- | ------------------------------------ |
| `("")`                                                 | &nbsp;—&nbsp;                    | → Fallback to PrintLogger if enabled |
| `("annoncements",)`                                    | `base_dir`                       | `annoncements.log`                   |
| `("e2e", "Login")`                                     | `base_dir/e2e`                   | `Login.log`                          |
| `("e2e", "Login", "happy paths", "Login without OTP")` | `base_dir/e2e/Login/happy paths` | `Login without OTP.log`              |

The **taxonomy is the folder tree**. The DOCX reports (see [`05-plugins-reports.md`](05-plugins-reports.md)) walk it recursively and emit one `.docx` per test case.

## `PrintAndFileLogger`

```python
class PrintAndFileLogger(ILogger):
    # self._print_logger = print_logger
    # self._file_logger = file_logger

    def info(self, msg, *args, **kwargs):
        self._print_logger.info(msg, *args, **kwargs)
        self._file_logger.info(msg, *args, **kwargs)
    # … same for the other levels …
```

It does nothing by itself: it holds a `PrintLogger` and a `FileLogger`, and passes every call on to both. This is what `terminal+file` uses: you follow the run in the terminal, and the files stay for the reports.

## `MutedLogger`

```python
class MutedLogger(ILogger):
    def set_prefix(self, prefix_thunk): return self
    def set_domain_taxonomy(self, taxonomy): return self
    def raw(self, *args, stream=None, **kwargs): pass
    def info(self, msg, *args, exc=None, **kwargs): pass
    # … etc, everything is pass …
    def cleanup(self): pass
```

- Framework's own internal tests (don't pollute the output).
- `match_page` with no explicit logger (`_logger = MutedLogger() if logger is None else logger`).
- Benchmarks where logging would skew the measurement.

## `EventLogger`: keeping what the others erase

A test fails, then passes on the next attempt. In between, `cleanup()` deleted its log file. And the terminal mixes the lines of every worker. So how could a report show what happened during the first attempt?

`EventLogger`, added after `1.1.14`, wraps another logger. It passes every call on to it, so nothing changes in the terminal or in the files. And on the way, it writes each line down as an **event**:

```python
events = EventsLog(Path(".reports") / "events" / f"{run_id}.jsonl")   # one for the whole run

def create_logger() -> ILogger:
    return EventLogger(create_matching_logger("terminal+file"), events=events)
```

Here is one of the events of a real run: the first attempt of a test that needed three.

```json
{
  "at": "2026-12-29T10:16:22.321829+00:00",
  "worker": "ThreadPoolExecutor-5_0",
  "taxonomy": [],
  "test": ["e2e", "Random pages", "Level 1", "Random error page render"],
  "attempt": 1,
  "watcher": null,
  "step": 2,
  "kind": "warning",
  "message": "Random error page render -- Test died! Life: 1/9",
  "path": null,
  "error_type": null,
  "error_message": null
}
```

Everything a report would want to know has its own field: which test, which attempt, which step. So it no longer has to guess from a line of text. In the file, each event takes a single line (that's the JSONL format). It is written right away, so a run that gets killed still leaves a readable file.

- **A screenshot** is an event of its own, of kind `screenshot`, and `path` gives the path of the image.
- **A line written by a watcher** has the name of the watcher in `watcher`. Its `step` is `null`, because a watcher runs next to the test and has no step of its own.
- **`cleanup()`** is passed on to the wrapped logger, but the events stay.

The test, the attempt and the watcher come from `set_scope` (see [`../09-ports.md`](../09-ports.md)).

These events then feed the run manifest, and after it the dashboard (see [`07-run-manifest-dashboard.md`](07-run-manifest-dashboard.md)).

## `set_prefix`, `Thunk`, `format_metadata_str`

```python
# src/ocarina/opinionated/loggers/utils/format_metadata_str.py
def _format_metadata_str(*, namespace: str, metadata: str) -> str:
    return "[" + namespace + "::" + metadata + "]"


def format_utc_date_metadata_str() -> str:
    return _format_metadata_str(
        namespace="UTC_DATE",
        metadata=datetime.now(UTC).isoformat(),
    )


def format_current_thread_metadata_str() -> str:
    return _format_metadata_str(namespace="THREAD", metadata=current_thread().name)


def concat_metadata(*formatters: Thunk[str]) -> str:
    ...
```

```
[UTC_DATE::2026-05-18T09:42:31.123456+00:00]
[THREAD::ThreadPoolExecutor-0_2]
```

The `[UTC_DATE::...]` is **consumed downstream** by `generate_docx_proof`:

```python
_DEFAULT_UTC_DATE_REGEX = re.compile(r"\[UTC_DATE::([^]]+)]")

def _replace_utc_date(line: str, *, utc_date_regex: re.Pattern[str],
                      format_date: Callable[[datetime], str]) -> str:
    def _repl(m: re.Match[str]) -> str:
        with suppress(Exception):
            local_dt = datetime.fromisoformat(m.group(1).replace("Z", "+00:00")).astimezone()
            return format_date(local_dt)
        return m.group(0)
    return utc_date_regex.sub(_repl, line)
```

The DOCX **rewrites** each `[UTC_DATE::...]` into a formatted local date. A format contract between the logger and the DOCX plugin.

`set_prefix`:

```python
exceptions_logger = PrintLogger()
    .set_prefix(
        lambda: concat_metadata(
            format_utc_date_metadata_str,
            format_current_thread_metadata_str,
        )
    )
    .set_domain_taxonomy(("Post-execution plugins",))
```

Every log gets its `[UTC_DATE::...][THREAD::...]` prefix, recomputed _lazily_ on each call.

## `cleanup()`

```python
def cleanup(self) -> None:
    if self._has_taxonomy():
        log_file_path = self._log_file_path
        if log_file_path.exists():
            if self._with_flush_effect:
                ...                        # prints the content to the terminal
            with suppress(Exception):
                log_file_path.unlink()
```

`TestFlow` calls it before retrying a test (see [`../05-orchestration/03-test-flow-retries.md`](../05-orchestration/03-test-flow-retries.md)). The file of the failed attempt is deleted, and the next one writes a new file at the same place.

`with_flush_effect` is `True` by default: the content of the file is printed to the terminal just before it is deleted. With `--logger file`, it's the only trace a failed attempt leaves in the terminal. `terminal+file` turns it off, since everything has already been printed there.

## When the taxonomy is empty

Without a taxonomy, a `FileLogger` can't tell which file to write to. By default, it then writes to the terminal, rather than lose the message or create a file without a name. That's what `with_fallback_on_print_logger_when_no_taxonomy_effect` is for. `terminal+file` turns it off too, or the line would show up twice.
