# §5 (coverage tables, per feature)

Schema:

| Scenario | Type | Expected result |
| -------- | ---- | --------------- |

Where:

- **Scenario** — the human-readable test name from `create_selenium_test(name="…")`. Quote verbatim.
- **Type** — one of the six in §3.
- **Expected result** — `PASS — <one-line reason>` or `**INTENTIONAL FAIL** — <gap reference>` or
  `PASS (firefox) / FAIL (chrome) — <BFcache or browser finding>`.

Enumerate every test, single and data-driven:

```bash
# Single tests — test_<x> = create_(selenium|playwright)_test(name="...", ...)
rg -nP 'create_(selenium|playwright)_test\(\s*\n?\s*name="([^"]+)"' src/tests/scenarios
# Data-driven families — list comprehension at the bottom of the scenario file
rg -n '\[\s*create_(selenium|playwright)_test\(' src/tests/scenarios
# Datasets that drive them — Sequence[Case] tuples
rg -n 'Sequence\[\w+Case\]' src/tests/scenarios/*/datasets
```

For each data-driven family:

1. Open the dataset module under `tests/scenarios/<feature>/datasets/<name>.py` and count the rows in the `Sequence[Case]` tuple.
2. Open the scenario module and find the name helper (often `_test_name(case)`) or the f-string used inside `create_selenium_test(name=...)`. Apply it
   to each case in order. Each becomes one §5 row.

For each row, read the scenario file's top docstring — it carries everything §5 needs already:

- **Flow:** arrow notation → confirms the test type (an arrow ending in `verify NOT <X> (intentional FAIL — …)` is a gap test; one ending in
  `verify <X>` is happy/unhappy).
- **Pre-fragments / Post-fragments:** lists the fragments wired in. Note for §5 if a row depends on something other than the default authentication
  fragment.
- **Body paragraph:** usually states the FRD §, the rationale, and the gap reference. Lift the gap citation directly.

Cross-check the row against the bottom of the scenario file: the literal `create_selenium_test(name="...", pre_test_scenarios_fragments=[...])` is
authoritative for the name and the wiring.

Add a §5 sub-table header per feature, in §6 order. The mapping from scenario-directory to campaign is derived from the suite factories — open each
`create_<x>_suite(...)` and look at which `tests/scenarios/<dir>/` modules it imports. Don't assume a directory naming convention; derive it.

## Pairwise datasets and risks

When a dataset comes from `design-pairwise-datasets`, put one line above its table: the model, the strength, the number of constraints and impossible
tuples, the valid rows out of the valid combinations, and the negative rows apart. This describes the design, not a test result.

Keep three things apart: input combinations are here in §5, submit paths in §4, browsers in §9.

When `RISK_MATRIX.md` exists, add the risk ids to each row, and check that the depth of the tests follows the quadrant (`assess-product-risks`). A Q1
risk without a test is a finding.
