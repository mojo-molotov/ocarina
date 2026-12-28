# Where watcher emissions hide

Five surfaces, in order of where they're easiest to miss:

### 1. Stray screenshot files in the burst

The screenshot folder mixes:

- Failure screenshots (taken by the framework hook on FAIL).
- Step screenshots (if the suite is configured to capture per-step).
- **Watcher screenshots** (taken by `watcher.report()`).

A burst of 4 shots around a test failure that includes a _fifth_ shot timestamped during the test body — that fifth shot is probably the watcher. It's
not "extra clutter". It's the quiet negative signal.

### 2. Log lines without a step ID

Most Ocarina log lines tie to a test step. Watcher log lines come from a _different thread_ (the daemon) and don't carry the same context. Look for:

- Lines whose source attribute names the watcher (`watcher=<name>` or similar).
- Lines whose level is INFO/WARN but whose message has the shape `<watcher name>: <observation>`.
- Lines that land _between_ two consecutive test-body lines, with a timestamp in the polling cadence (every `poll_interval` seconds — see
  `analyse-watcher-flakiness`).

### 3. Report entries that aren't PASS / FAIL / SKIP

If the run's JSON / DOCX has a section, attachment, or row that doesn't map to any test result — that's almost certainly a watcher attachment. Many
Ocarina-style reports embed watcher reports as attachments on the _containing test_, but the attachment is the negative signal, not the test status.

### 4. Cache-size or "things observed" counts at stop

Per `analyse-watcher-flakiness`, instrumentation can log `len(watcher.cache)` at `stop`. A non-zero cache means the watcher _saw distinct
undesirables_. Even if no `report()` fired (because the callback dedup'd before reporting), the cache size is itself a signal that something matched
the watcher's predicate.

### 5. The absence of expected emissions

The inverse: if a watcher is _known_ to fire on a recurring overlay (e.g. a cookie banner that always appears for first-session users), and the run
report shows zero emissions for it, that's also a signal — either the overlay stopped appearing (good, but worth knowing) or the watcher broke
silently (per `analyse-watcher-flakiness §2`: swallowed callback exceptions).
