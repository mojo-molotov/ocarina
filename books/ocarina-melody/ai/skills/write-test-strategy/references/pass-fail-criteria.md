# §7 (pass/fail criteria)

Four buckets:

1. **Everything passes on every browser except the two categories that follow** — enumerate the principal pass categories (happy paths, unhappy paths,
   edge cases, cross-feature flows, permanent security regression guards that are green).
2. **Intentional gap fails — red on every browser, by design** — one bullet per gap, with the FRD reference.
3. **Expected cross-browser reds** — per-browser per-test (e.g., red on browser A / green on browser B), each with the gap-inventory + FRD reference.
4. **Environmental flakes under parallel workers** — the shared-infrastructure contention, cold-start, driver-artifact entries the project has
   documented. Reference the gap inventory's environmental-artifact entries.

The flake categorisation in bucket 4 hinges on the project's `transient_errors` constant (typically `src/constants/transient_errors.py`): exceptions
listed there auto-retry, so a one-shot occurrence followed by a green retry is the expected shape. A failure that survives all retries with a known
transient signature is the documented artifact, not a regression. Cite the file in §7 so reviewers know which exceptions are retried. A wrong result
(`UnexpectedResultError`: a fault seen on screen) never belongs to bucket 4: a defect that comes and goes is a regression, not a flake. A timeout
alone is not a wrong result.

Add `Note on …` paragraphs for any flake category that needs explanation (cold-start, browser-runtime quirk, infrastructure-side contention, etc.).
These are the dispatch lines a reviewer needs when they see a fail and want to know whether it's a known artifact or a regression.
