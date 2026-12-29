---
title: "04.06 — Property-based testing (hypothesis)"
description: "Ocarina's property-based testing with hypothesis: generating inputs and checking universal properties of the invariant predicates."
weight: 6
date: 2026-05-20
series: ["internal-tests"]
series_order: 6
tags: ["invariants"]
---

# 04.06&nbsp;—&nbsp;Property-based testing (`hypothesis`)

> A single file (`test_invariants_properties.py`), but the pattern is interesting: we **generate** inputs and verify **universal properties** of the invariant predicates.

## The concept

`hypothesis` auto-generates _test cases_ that satisfy given constraints, then checks a property holds for every generated case. On failure, _hypothesis_ does **shrinking** to find the **smallest counter-example**.

```python
@given(st.integers())
def test_is_positive_agrees_with_gte_zero(n: int) -> None:
    assert _raises(is_positive, n) == (n < 0)
```

`_raises` says whether the invariant raised an error. So the test fits in one sentence: `is_positive` refuses a number if, and only if, it is negative. `hypothesis` tries 100 integers, and not in a purely random way: it favors the ones that hurt, like 0 or very large numbers.

## Properties tested in Ocarina

| What is tested                                                          | Property                                                     |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| `is_positive`, `is_not_zero`, `is_equal_to`, `is_less_than_or_equal_to` | They agree with `>=`, `!=`, `==` and `<=`                    |
| `is_in`                                                                 | It agrees with the `in` operator                             |
| `is_str`, `is_none`, `is_not_none`, `is_truthy`                         | They agree with Python, on values of every type              |
| `is_empty`, `has_unique_elements`                                       | They agree with `len` and `set`                              |
| A chain of invariants                                                   | It reports one error per failing invariant, no more, no less |
| `.otherwise()`                                                          | It is an "or": the chain is valid if either one is           |

The invariants that read text, like `is_email`, are tested another way, with examples picked by hand in `test_assertions.py`.

## Why `hypothesis` rather than explicit tests

| Explicit tests                             | Hypothesis                                            |
| ------------------------------------------ | ----------------------------------------------------- |
| Covers the cases you thought of            | Covers the cases you _didn't_ think of                |
| If you miss an edge case, the test passes  | If an edge case exists, _hypothesis_ tends to find it |
| Maintenance: add an edge case = add a test | Maintenance: the property is stable                   |
| Documents _what works_                     | Documents _the mathematical property_                 |

## What you see at the end of the run

`make test` adds the `--hypothesis-show-statistics` option, which sums up each property:

```
tests/scenarios/test_invariants_properties.py::test_is_positive_agrees_with_gte_zero:

  - during generate phase (0.02 seconds):
    - Typical runtimes: < 1ms, of which < 1ms in data generation
    - 100 passing examples, 0 failing examples, 0 invalid examples

  - Stopped because settings.max_examples=100
```

Many invalid examples? `hypothesis` spends its time making them for nothing, and the strategy needs another look. An abnormal time? The tested code is slow for some values.

## When a property is false

Say that `is_positive` has a bug, and lets the numbers from -10 to -1 through:

```
Falsifying example: test_is_positive_agrees_with_gte_zero(
    n=-1,
)
```

`hypothesis` may have hit -7 first, but it doesn't stop there. It looks for the simplest value that still fails, and gives `-1`. This is called _shrinking_, and it saves a lot of searching.

It doesn't find everything, though. If the bug only lets the number -1 through, the 100 tries may well never hit it. So when you know a tricky value, write it in a test yourself.

## Limits

`hypothesis` does **not** replace functional tests; it complements them.

Very useful for:

- "_Pure_" functions (one input, one deterministic output).
- Invariants ("_this property holds for all `x`_").

Hence concentrated in `test_invariants_properties.py`.

## Fuzzing

`hypothesis` can also do _stateful testing_ (`RuleBasedStateMachine`)&nbsp;—&nbsp;generates sequences of actions on a mutable state. **Not used** in Ocarina.

- Main classes (`Test`, `TestSuite`) are _immutable_ or stateful in a strictly controlled way.
- The DSL is declarative.
