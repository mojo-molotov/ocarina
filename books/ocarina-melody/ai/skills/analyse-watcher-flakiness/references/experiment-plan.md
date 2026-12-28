# Surface the experiment plan

```markdown
# Watcher-flakiness analysis plan

## Hypothesis

<one-sentence>

## Watchers under scrutiny

- `<name>` — callback `<path:line>`, poll_interval `<s>`, attached to `<scenario(s)>`.

## Failure shapes to check (from the eight)

- §1 concurrent driver access — run with / without the watcher attached.
- §2 swallowed callback exceptions — inject a forced `report()` at callback entry.
- §3 / §4 poll interval — sweep `[0.1, 0.5, 1.0, 2.0]` seconds.
- §5 cache pathology — log `len(watcher.cache)` at stop.
- §6 screenshot racing — tag watcher reports with `[watcher: <name>]`.
- §7 stop / join boundary — log `enter_callback` / `exit_callback` per cycle.
- §8 firing rate on known trigger — N replays against a deterministic banner.

## Instrumentation (temporary, will be reverted)

- `src/<callback file>.py:<line>` — log entry / exit / cache size.
- `src/<scenario file>.py:<line>` — toggle to attach / detach the watcher.

## Run shape

- Replays: <N, default 5>.
- Browsers: <chrome | firefox | both>.
- Workers: <as configured>.
- Two passes per interval: with-watcher / without-watcher.

## Output capture

- Logs root per `pick-logs`.
- Screenshots per `pick-screenshots` — filter for `[watcher: …]` tag.

## Restore

- Revert all instrumentation + put the original watcher config back. Do not commit.
```

Wait for the user's go. Modifying a watcher (or its attachment) is authoring data.
