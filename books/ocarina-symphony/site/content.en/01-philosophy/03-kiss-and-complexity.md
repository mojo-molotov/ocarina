---
title: "01.03 — KISS and ostentatious complexity"
description: "KISS properly understood: the difference between simple and unsophisticated, and what Ocarina leaves out to keep test scenarios readable."
weight: 3
date: 2026-05-20
series: ["philosophy"]
series_order: 3
tags: ["rop", "typing"]
---

# 01.03&nbsp;—&nbsp;KISS and ostentatious complexity

> KISS doesn't mean unsophisticated. In Ocarina, a simple result is the product of careful design, and every feature left out was left out on purpose.

## Simple ≠ unsophisticated

**KISS** (_Keep it simple, stupid_) is often read as "don't put much work into it." Ocarina takes the opposite view: what's simple is the **result** of the work. A terminal state, not a starting one.

A test scenario reads as a flat list of steps. Behind it sit a typed result, a state machine that rejects invalid sequences, and lazy composition. That machinery exists so the person writing the scenario never has to think about it.

## What Ocarina leaves out

Each of these refusals matches a _design choice_:

| Refusal                             | Ocarina choice                                                                                                                                                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bending ROP                         | `Result[T]`, state machine `ActionStart → ActionFailure → ActionSuccess → ActionChain`, `Neutral*` for the failure rail. Strictly linear. Can't be hijacked. See [`../02-ocarina/03-railway/02-action-chain-states.md`](../02-ocarina/03-railway/02-action-chain-states.md). |
| Hooks in the middle of test steps   | Hooks locked to `create_act(on_failure=…, on_run_effect=…, act_counter_effect=…)`. No injectable _global_ hook. See [`../02-ocarina/03-railway/05-create-act-hooks.md`](../02-ocarina/03-railway/05-create-act-hooks.md).                                                    |
| Giving up typing                    | `mypy strict = true`, `ruff select = ALL`, PEP 695 generics everywhere, `pytest-mypy-plugins` to _test the types_. See [`../04-internal-tests/04-mypy-plugins-types.md`](../04-internal-tests/04-mypy-plugins-types.md).                                                     |
| Rewriting in Rust                   | Pure Python. The framework's subject is _readability_ and _trade vocabulary_, not raw performance&nbsp;—&nbsp;which doesn't depend on the orchestration language here.                                                                                                       |
| Eager execution, hidden IoC         | `Effect`, `Thunk`, `ChainRunner`, `validate(...).execute()`, `Watcher.callback`&nbsp;—&nbsp;everything's lazy, IoC documented in the code. See [`../03-functional/`](../03-functional/README.md).                                                                            |
| "Declarative object-oriented" style | `@final` everywhere. No uncontrolled inheritance. Extension by **composition** (closures, project adapters).                                                                                                                                                                 |

## Simplicity as the metric

A first test scenario should look obvious to whoever reads it. If it needs explaining, the design has failed, however clever the code behind it.

So complexity has to earn its place: it's accepted inside the framework when it removes some from the scenarios, and refused when it only shows off technique.

## A documented failure is worth more than a forced green

The same reasoning applies to test results. A suite that is always green says little if the known defects have been hidden to keep it that way.

`ocarina-with-ai-example` keeps its tests red on CURA's gaps (see [`../08-ai-example/05-security-gaps.md`](../08-ai-example/05-security-gaps.md)). From `CURA_TEST_STRATEGY.md`:

> Any failure outside the intentional gap fails and the expected chrome BFcache reds listed above (plus the `--workers 3` contention flake) is either a regression or a transient network error. Transient errors are auto-retried; persistent failures require investigation.

And the rule is engraved in the AI project's `CLAUDE.md`:

> Spec changes: `update-frd-and-tests` (FRD first, tests follow). **Gap tests are reframed, not flipped.**

## Practicality as the goal

Ocarina solves _small problems_ without creating bigger ones. It aims to be practical, and simplicity is how it gets there.
