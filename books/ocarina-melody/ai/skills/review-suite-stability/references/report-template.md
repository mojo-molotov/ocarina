# Report

Use this exact template:

```markdown
# Suite stability — <N> replays × Firefox/Chrome on <main HEAD | branch | local snapshot>

## Categories (from the test-strategy doc)

- Pass everywhere: <count> tests
- Intentional gap fails: <list of names>
- Chrome BFcache reds: <list of names>

## Results

### Stable

- All `Pass everywhere` tests passed <N>/<N> on both browsers.
- All intentional gap fails failed <N>/<N> on both browsers.
- All Chrome BFcache reds: passed <N>/<N> on Firefox; failed <N>/<N> on Chrome.

### Flakes

- <test name> — Firefox: P/P/F; Chrome: P/P/P. Investigate.
- <test name> — Chrome: P/F/P. Investigate.

### Regressions (Pass-everywhere tests that failed)

- <test name> — Firefox: P/P/F. Trace the failing run: `<run-id>`.

### Surprise greens

- <test name> (intentional gap (per the test-strategy doc)) — Chrome: P/F/F. One run passed unexpectedly. Likely §A-ENV-1 transport flake (per
  §A-ENV-1 — rapid-POST drop under `--workers 3` mimics rejection). Re-run to confirm; do **not** flip the gap test to green without verification (see
  the `empiricism` skill).

### Surprise reds on Firefox

- <test name> (Chrome BFcache red) — Firefox: F. The BFcache exposure is supposed to be Chrome-only; Firefox failing is new. Investigate.

## Verdict

<stable / flakes detected / regressions detected — pick one and lead with it>
```

Print the report; do not write it to a file unless the user asks.
