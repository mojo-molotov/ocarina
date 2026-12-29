# Examples

### Right after a run

```bash
ls -dt <reports-root>/docx/*/ | head -1
# → <reports-root>/docx/9d0b/
ls -t  <reports-root>/json/*.json | head -1
# → <reports-root>/json/e0da3b42.json
```

Surface both; user opens the JSON for pass/fail at a glance, or picks one DOCX for visual review.

### Eyeballing a report after a screenshot-rule change

The user just landed the screenshot-per-`drive_page` rollout. They want one rich scenario's DOCX to confirm the report replays the journey:

```bash
find "$latest_docx_run/<SUT-NAME> E2E/User journeys/Cross-feature flows" -name "Journey*.docx"
```

Hand the path; user opens it; per-`drive_page` screenshots should make the journey legible end-to-end.

### Comparing two runs (e.g. before / after a fix)

```bash
ls -dt <reports-root>/docx/*/ | head -2
ls -t  <reports-root>/json/*.json | head -2
```

Two paths each; pair the corresponding DOCX run dir with its JSON (by run wall-clock, the pair has near-identical mtimes — they were written in the
same `run_plugins` invocation in `main.py`). Useful for the `review-suite-stability` flow.

### Sorting trap — what NOT to do

```bash
ls <reports-root>/json/ | head -1   # wrong — alphabetical, returns the lexicographically-first JSON
ls <reports-root>/docx/ | head -1   # wrong — same
```

Use `-t` (sort by mtime). Same rule as in `pick-screenshots` and `pick-logs`. The UUID/run-id prefixes are random; alphabetical order is meaningless.
