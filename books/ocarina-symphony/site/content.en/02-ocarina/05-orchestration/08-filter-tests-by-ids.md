---
title: "02.05.08 — filter_tests_by_ids"
description: "filter_tests_by_ids: filtering a suite's tests through the mutually exclusive only and exclude CLI flags."
weight: 8
date: 2026-05-20
series: ["orchestration"]
series_order: 8
tags: ["ocarina"]
---

# 02.05.08&nbsp;—&nbsp;`filter_tests_by_ids`

> Source file: [`src/ocarina/dsl/testing/filter_tests_by_ids.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/filter_tests_by_ids.py)
>
> Called by `TestSuite.__init__` to apply the CLI flags `--only <ids>` and `--exclude <ids>`. Mutually exclusive&nbsp;—&nbsp;can't pass both. The tag filter, `--tag`, comes at the end of the page.

## Code

```python
def filter_tests_by_ids[Driver](
    tests: Sequence[Test[Driver]],
    *,
    only: Iterable[str] = (),
    exclude: Iterable[str] = (),
    logger: ILogger,
) -> Sequence[Test[Driver]]:
    only_set = set(only)
    exclude_set = set(exclude)

    if only_set and exclude_set:
        raise ValueError("--only and --exclude cannot be used together")

    known_ids = {test.test_id for test in tests}

    if only_set:
        matched = only_set & known_ids
        if matched:
            joined = ", ".join(sorted(matched))
            logger.info(f"--only: matched test IDs: {joined}")
        return [test for test in tests if test.test_id in only_set]

    if exclude_set:
        matched = exclude_set & known_ids
        if matched:
            joined = ", ".join(sorted(matched))
            logger.info(f"--exclude: matched test IDs: {joined}")
        return [test for test in tests if test.test_id not in exclude_set]

    return tests
```

## Four guarantees

### 1. Mutex `--only` / `--exclude`

```python
if only_set and exclude_set:
    raise ValueError("--only and --exclude cannot be used together")
```

Passing both is a _runtime_ error (not a _mypy_ one). Semantically nonsense: "keep only A, B" AND "exclude C, D"? At the CLI level, doesn't make sense. The mutex kills ambiguity.

This constraint is also formalized CLI-side in `_create_validate_only_exclude_mutex_effect` (see [`../11-opinionated/03-selenium-cli.md`](../11-opinionated/03-selenium-cli.md)). The user sees the error _before_ the suite is even constructed.

### 2. _Silent ignore_ of unknown IDs

If the user passes `--only test_login,test_typo` and `test_typo` doesn't exist (typo), Ocarina **silently ignores** `test_typo`:

```python
return [test for test in tests if test.test_id in only_set]
```

No match for `test_typo` → it just doesn't appear. No error, no warning.

The reasoning, spelled out in the docstring:

> Unknown IDs (not matching any test.test_id) are silently ignored, so a typo in a CI script does not break the run.

→ Pragmatic call: a typo in an ID doesn't break the CI. There is a price, though. If **none** of the IDs exists, the run is empty, and it ends without a failure.

### 3. Log of matched IDs

```python
matched = only_set & known_ids
if matched:
    joined = ", ".join(sorted(matched))
    logger.info(f"--only: matched test IDs: {joined}")
```

```
Login happy paths: filtering tests... --only: matched test IDs: login_no_otp, login_otp
```

Sorted, comma-separated. 20 IDs still reads cleanly. It's also where you spot a misspelled ID, since it's missing from the list.

### 4. If neither `only` nor `exclude` → return `tests` as-is

```python
return tests
```

`TestSuite(... only_ids=(), exclude_ids=())` adds **no copy**, **no overhead**. Default case.

## Prefixed logger

```python
logger=create_logger().set_prefix(lambda: f"{self.name}: filtering tests...")
```

→ Log line becomes `Login happy paths: filtering tests... --only: ...`. The prefix is **lazy** (`Thunk[str]`), recomputed on every log. See [`../09-ports.md`](../09-ports.md), `ILogger.set_prefix` section.

## Integration in `TestSuite.__init__`

```python
# in TestSuite.__init__
self._tests_by_ids = filter_tests_by_ids(
    tests,
    only=only_ids,
    exclude=exclude_ids,
    logger=create_logger().set_prefix(
        lambda: f"{self.name}: filtering tests..."
    ),
)
```

Filtering happens at **suite construction**, not at execution.

- `test_id` uniqueness is checked **before** filtering, on every test. Name uniqueness is checked **after**, on the tests that are left.
- If saturation is on and only one test survives, _that test_ gets cloned up to `max_workers`.

## Smoke edge case

You can _filter_ with `--only`, which applies **to every suite**.

- No smoke test matches `--only` → empty smoke suite → `campaign_has_failed` returns `False` → main runs, smoke bypassed.
- No main test matches either → empty `_results`.

`--only` is a filter, not a hierarchy selector. You can filter cross-cuttingly by ID.

## Diagram

```
                ┌────────────────────────────────┐
                │ filter_tests_by_ids(tests,     │
                │   only=..., exclude=...)       │
                └──────────────┬─────────────────┘
                               ▼
                ┌────────────────────────────────┐
                │ only_set && exclude_set ?      │── True ─► raise ValueError
                └──────────────┬─────────────────┘
                               ▼
                ┌────────────────────────────────┐
                │ only_set non-empty ?           │── True ─► log matched IDs
                └──────────────┬─────────────────┘            return [test for test in tests if test.test_id in only_set]
                               ▼
                ┌────────────────────────────────┐
                │ exclude_set non-empty ?        │── True ─► log matched IDs
                └──────────────┬─────────────────┘            return [test for test in tests if test.test_id not in exclude_set]
                               ▼
                          return tests
```

## Picking tests by topic: `--tag`

An ID points at one precise test. But how do you run "everything about logging in", or "everything that covers risk RI-03"? You would have to maintain a list of IDs, and remember to add every new test to it.

With tags, added after `1.1.14`, the test itself says what it is about. You can put them on a test, a suite or a campaign, and they are inherited downward:

```python
TestCampaign(name="Smoke", tags=("smoke",), suites=[
    TestSuite(name="Login", tags=("auth",), tests=[
        Test(name="Login - John Doe", tags=("RI-03",), ...),   # smoke, auth, RI-03
        Test(name="Login - wrong password", ...),              # smoke, auth
    ], only_tags=get_tags(), ...),
], ...)
```

```bash
python src/main.py --tag RI-03          # one test
python src/main.py --tag RI-03 auth     # both tests
```

A test is kept as soon as it has **at least one** of the requested tags, its own or an inherited one:

```python
@property
def _tests(self) -> Sequence[Test[Driver]]:
    if not self._only_tags:
        return self._tests_by_ids
    return [
        test
        for test in self._tests_by_ids
        if self._only_tags & self._all_tags_of(test)
    ]

def _all_tags_of(self, test: Test[Driver]) -> Tags:
    return self._campaign_tags | self.tags | test.tags
```

Tags come on top of the ID filter, they don't replace it. With `--exclude login_otp --tag auth`, you run every `auth` test except `login_otp`.

`--tag` does nothing on its own: the project's adapter passes its value to the suite, in `only_tags`, as it already does for `only_ids`.

### A typo in a tag stops the run

That's the big difference with `--only`. If no test of the cycle has the requested tag, Ocarina raises a `NoTestSelectedError` instead of finishing without having checked anything (see [`07-test-cycle-modes.md`](07-test-cycle-modes.md)).
