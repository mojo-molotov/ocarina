### Key concepts

- **`Thunk[T]`**: a zero-argument callable returning `T`. The building block of lazy evaluation in Ocarina.
- **`Result[T]`** is a discriminated union (`Ok[T] | Fail`), not an exception. `Fail` is not generic — the error channel is always `Exception` (deliberate KISS choice). Pattern-matched with `TypeGuard`.
- **Closures as IoC**: instead of DI containers or service locators, Ocarina captures dependencies in closures at construction time. `create_just_log_error(logger=...)(msg)(exc)` is a closure.
- **Fold left**: `chain_actions` is `functools.reduce` over thunks, threading the accumulated `Result[T]`. Short-circuits on first `Fail`.
- **PEP 695**: Ocarina requires Python 3.14+ because it uses the new type alias syntax. The chapter explains the generics design.
- **Sealed unions**: `@final` on `Ok` and `Fail` + exhaustive `match` = the type checker guarantees every case is handled.
- **Why a dedicated chapter** (framing): Ocarina's code is small but embodies a serious number of FP patterns; this chapter names them, justifies them, and points to where they live.

### Connections

- The types described here live in Ch 02 (framework internals)
- Tests for these FP patterns → Ch 04 (hypothesis properties, mypy plugins)
- How they appear in practice → Ch 07 (ocarina-example scenarios)

### Not covered here

General FP theory beyond what Ocarina applies. Haskell / F# / OCaml lineage is in Ch 12 (lambda calculus article). Category theory, monads as mathematical objects — not here.
