---
title: "04.05 — Snapshot testing (syrupy)"
description: "Ocarina's snapshot testing with syrupy: serializing the output of pretty_print_results and results_to_json, compared against later runs."
weight: 5
date: 2026-05-20
series: ["internal-tests"]
series_order: 5
---

# 04.05&nbsp;—&nbsp;Snapshot testing (`syrupy`)

> `syrupy` is a pytest plugin that serializes a test's output into a `.ambr` file and compares to subsequent runs. Used for the output of `pretty_print_results` and `results_to_json`.

## `.ambr`

```
tests/opinionated/plugins/reports/__snapshots__/
├── test_pretty_print_results.ambr
└── test_results_to_json.ambr
```

Generated and managed by `syrupy`.

## Example

```python
# tests/opinionated/plugins/reports/test_pretty_print_results.py
def test_empty_campaign_fully_omitted(snapshot: SnapshotAssertion) -> None:
    """Campaign where every suite is empty is not printed at all."""
    results: TestCycleResults = {
        "Empty campaign": {"Suite A": {}, "Suite B": {}},
        "Active campaign": {"Suite C": {"Test 1": _ok()}},
    }
    assert _run(results) == snapshot
```

`_run` calls `pretty_print_results` and keeps the printed lines. Here is what `syrupy` recorded for this test:

```
# name: test_empty_campaign_fully_omitted
  list([
    'Active campaign',
    '• Suite C',
    '  › Test 1',
    '    » PASSED',
    '',
    'Test results:',
    '1 PASSED',
  ])
# ---
```

The empty campaign appears nowhere. That is what the test checks, and you see it at a glance.

The `snapshot` (`syrupy` fixture):

- First run → writes the content to `.ambr`.
- Subsequent runs → compares. Diff → test fails.
- `pytest --snapshot-update` (or `make update-snapshots`) → rewrites the snapshots with the new value.

## Why not directly an `assert out == "Dashboard\n• ..."`

| Direct `assert out == "..."`                  | Snapshot                                  |
| --------------------------------------------- | ----------------------------------------- |
| The test must contain _all_ the output inline | The output lives in a dedicated file      |
| Output refactor = rewrite the test            | Output refactor = `make update-snapshots` |
| Poor readability (\n, hard indentation)       | Readable (the `.ambr` is human-readable)  |
| No readable diff on fail                      | `syrupy` produces a precise diff          |

## `make update-snapshots`

```makefile
.PHONY: update-snapshots
update-snapshots:
	@echo "Running tests (only to update snapshots)..."
	-pytest --snapshot-update
```

When you deliberately change `pretty_print_results`'s format (say "_switch from `›` to `››`_"), run `make update-snapshots` and review the `.ambr`'s git diff to validate the change.

## `-` before `pytest`

The `-` is a Makefile convention&nbsp;—&nbsp;"_keep going even if the command fails_". Here, that is what we want: a test that fails _before_ writing its snapshot must not keep the others from writing theirs. To run the tests, though, this dash is a trap (see [`02-cram-prysk.md`](02-cram-prysk.md)).

## `test_results_to_json.py`

```python
def test_nothing_written_when_all_suites_empty(
    tmp_path: Path, snapshot: SnapshotAssertion
) -> None:
    """All campaigns and suites empty → no JSON file created, warning issued."""
    results: TestCycleResults = {
        "Campaign A": {"Suite 1": {}, "Suite 2": {}},
        "Campaign B": {"Suite 3": {}},
    }
    _, logger = _run(results, tmp_path)

    assert not (tmp_path / FIXED_FILENAME).exists()
    assert logger.warning.call_args_list == snapshot
```

The JSON is compared once read back, not as a block of text. Only its content matters: changing the indentation of the file breaks no test.

## The major snapshot advantage for reports

A report's output format is a **contract**: a downstream parser reads it. The snapshot captures the _exact_ contract&nbsp;—&nbsp;accidentally change the output and the test fails.

More solid than `assert "PASSED" in out and "FAILED" in out` (which would silently survive a complete format overhaul).

## Tests that _aren't_ snapshots

Anything that isn't formatted output stays on normal assertions.

Snapshot is reserved for:

- `pretty_print_results` (hierarchical ANSI output).
- `results_to_json` (structured JSON).

DOCX isn't snapshotted (too bulky, binary format), but `test_docx_tests_proofs.py` checks that **a valid file is produced** and **contains certain key strings**.
