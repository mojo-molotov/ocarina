---
title: "04.04 — Static typing tests (pytest-mypy-plugins)"
description: "Ocarina's static typing tests through pytest-mypy-plugins: checking that what should be a mypy error actually is one."
weight: 4
date: 2026-05-20
series: ["internal-tests"]
series_order: 4
tags: ["typing"]
---

# 04.04&nbsp;—&nbsp;_Static typing_ tests (`pytest-mypy-plugins`)

> Four `test_types.yml` files that test _the checker's behavior_. A testing dimension **unique** to Ocarina in its way: we make sure that what _should_ be a _mypy_ error actually is one.

## Listing

```
tests/
├── dsl/
│   ├── invariants/test_types.yml
│   └── testing_with_railway/test_types.yml
└── opinionated/
    ├── cli/test_types.yml
    ├── infra/test_types.yml
    └── plugins/reports/...   (snapshots — not YAML)
```

## YAML

```yaml
- case: compatible_predicate_types
  description: Predicates should accept values of compatible types
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_email, is_positive

    validate(1234).assert_that(is_positive)
    validate("a@a.com").assert_that(is_email)
```

Without `out:` → we expect `mypy` to pass **without error** on the given code.

```yaml
- case: incompatible_predicate_type
  description: Predicates should reject values of incompatible types
  regex: true
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_email, is_positive

    validate(1234).assert_that(is_email)
    validate(1234).assert_that(is_positive).assert_that(is_email)
  out: |
    main:4: error: .* incompatible type .*
    main:5: error: .* incompatible type .*
```

With `out:`, we expect an error, on a given line. `regex: true` avoids copying the whole message, which changes a little from one version of _mypy_ to the next.

## The invariants

```yaml
- case: generics_preserved_through_chain
  description: Generic type parameter T should be preserved across validation chain
  regex: true
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_positive, is_not_zero

    result = validate(42).assert_that(is_positive)
    reveal_type(result)  # N: Revealed type is .*ValidationAssertBlock\[.*int.*\]

- case: then_allows_type_change
  description: .then() should allow switching to a different type in the validation chain
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_positive, is_email

    validate(42).assert_that(is_positive).then("email@test.com").assert_that(is_email)
```

The `# N:` comment says what _mypy_ must answer on that line: here, that the chain is still about an `int`. It is another way to write the `out:`, right next to the code.

## The action chain

```yaml
- case: execute_on_action_start_not_allowed
  description: .execute() is not available on ActionStart (missing handlers)
  regex: true
  main: |
    from ocarina.dsl.testing_with_railway.internals.action_chain import ActionStart
    from ocarina.railway.result import Ok

    ActionStart(lambda: Ok(42)).execute()
  out: |
    main:4: error: .* has no attribute "execute".*

- case: chain_actions_mixed_types_rejected
  # mypy limitation: mixed types cause inference failure rather than a clean incompatible type error.
  description: chain_actions rejects ActionSuccess of incompatible types
  regex: true
  main: |
    from ocarina.dsl.testing_with_railway.internals.action_chain import ActionStart
    from ocarina.dsl.testing_with_railway.chain_actions import chain_actions
    from ocarina.railway.result import Ok

    a_int = ActionStart(lambda: Ok(1)).failure(lambda e: None).success(lambda: None)
    a_str = ActionStart(lambda: Ok("x")).failure(lambda e: None).success(lambda: None)
    chain_actions(a_int, a_str)
  out: |
    main:7: error: .*[Cc]annot infer.*
```

The first case checks that you can't execute an action without saying what to do on failure and on success. The second one checks that you can't mix two types in the same chain. _mypy_ refuses it, but with a rather vague message, and the comment in the test warns the next reader.

## Why test typing

### 1. The DSL's safety **depends on** typing

The `ActionStart → ActionFailure → ActionSuccess → ActionChain` state machine is secured _by typing_. A regression in the DSL code that breaks this property has to surface. A runtime test isn't enough&nbsp;—&nbsp;we need a test on the checker.

### 2. `reveal_type`s document the inferences

A `reveal_type(result)` in a YAML test tells you exactly what _mypy_ infers. These tests **document** the expected inferences.

### 3. Refactor safety

A contributor refactors `validate` and breaks `T` preservation → the YAML type test catches it. No need to re-read every user scenario to notice the checker is letting through things it should reject.

## Invocation by pytest

```
pytest tests/dsl/invariants/test_types.yml
```

The `pytest-mypy-plugins` plugin loads the YAML, runs each `case`:

1. Creates a Python file with the contents of `main`.
2. Runs _mypy_ on it.
3. Compares the output to the `out` field (or expects nothing if `out` is absent).
4. PASS/FAIL accordingly.

## `regex: true`

With `regex: true`, the expected message is a regular expression. That is what makes `.*int.*` possible above, and accepts every way _mypy_ has of naming an integer: `int`, `builtins.int`, etc. So the test doesn't break with each new version of _mypy_.

## DSL tested dynamically and statically

Any change to `validate.py`, `assertions.py`, `validation_chain.py`, `action_chain.py`, `chain_actions.py`, `match_page.py`, `create_act.py` must pass:

- The pytest scenario tests (~behavior).
- The cram tests (CLI).
- **The YAML mypy tests** (~typing).

That's what makes the DSL **stable**: you can't break it at _any_ level without a failing test telling you.

## The omission on the `pyproject.toml` side

```toml
[tool.coverage.run]
omit = [
    ...
    "src/ocarina/custom_types/*",
    "src/ocarina/ports/*",
    "src/ocarina/opinionated/cli/phantoms.py",
    ...
]
```

These _shape_ files aren't in pytest's coverage (detection runs on dynamically executed code; coverage doesn't account for static tests).

Coverage here is brought **by the `pytest-mypy-plugins` (YAML) tests.**
