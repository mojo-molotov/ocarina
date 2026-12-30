---
title: "00.02 — Stack / responsibility / license matrix"
description: "A full per-project matrix: language, version, main stack, tooling, distribution mode and license."
weight: 2
date: 2026-05-20
series: ["big-picture"]
series_order: 2
tags: ["typing", "ci-cd"]
---

# 00.02&nbsp;—&nbsp;_Stack / responsibility / license_ matrix

| Repository                        | Role                                                                                         | Language   |  Version  | Primary stack                                                                                                                                                            | Tooling stack                                                                                                                                                                                                                              | Distribution                               | License |
| --------------------------------- | -------------------------------------------------------------------------------------------- | ---------- | :-------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | :-----: |
| `ocarina`                         | Browser e2e test framework                                                                   | Python     | **3.14+** | `hatchling`, `python-docx` (sole runtime dependency), `selenium` + `playwright` (dev only)                                                                               | `ruff` (ALL), `mypy` strict, `pytest`, `hypothesis`, `pytest-mypy-plugins`, `syrupy`, `prysk` (cram), `allure-pytest`, `pre-commit`, `build`                                                                                               | PyPI, v**1.2.1**                           |   MIT   |
| `ocarina-example`                 | Canonical e2e suite against the Igoristan                                                    | Python     | **3.14+** | `ocarina == 1.2.1`, `selenium ≥ 4.47`, `python-dotenv`, `dogpile.cache`, `requests`, `redis`, `python-docx`                                                              | `ruff`, `mypy`, `pre-commit`                                                                                                                                                                                                               | Source only                                |   MIT   |
| `ocarina-with-playwright-example` | The same suite, with Playwright                                                              | Python     | **3.14+** | `ocarina == 1.2.1`, `playwright ≥ 1.62`, and the same libraries                                                                                                          | `ruff`, `mypy`, `pre-commit`                                                                                                                                                                                                               | Source only                                |   MIT   |
| `ocarina-with-ai-example`         | e2e suite against CURA Healthcare, co-written with Claude Code                               | Python     | **3.14+** | `ocarina == 1.2.1`, `selenium ≥ 4.47`                                                                                                                                    | `ruff`, `mypy`, `pre-commit`                                                                                                                                                                                                               | Source only                                |   MIT   |
| `igoristan`                       | Public SUT, deliberately chaotic web app                                                     | TypeScript | **6.0.x** | **React 19.2**, **Vike 0.4** (SSG), **Vite 7.3**, **TailwindCSS 4**, `valibot`, `react-hook-form`, `react-dropzone`, `usehooks-ts`, `throttleit`, `lucide-react`, `uuid` | `pnpm 11`, **Node 24**, **`wireit`** (orchestrator), `eslint 9` (flat), `prettier 3.9`, `husky`, `lint-staged`, `commitlint`, `commitizen`, `terser`, `rollup-plugin-visualizer`, `vite-plugin-compression`, `@qalisa/vike-plugin-sitemap` | GitHub Pages (`/igoristan/`)               | _none_  |
| `tests-workers`                   | OTP / Corsicadex backend, the substrate that exercises **parallelization** and **API tests** | TypeScript | **5.9.3** | **Vercel Edge Functions** (`runtime: "edge"`), `@upstash/redis`, `otplib`, `next` types (`NextRequest`)                                                                  | `pnpm 11.x`, `@vercel/node` (types)                                                                                                                                                                                                        | Vercel: `https://tests-workers.vercel.app` |   ISC   |
| `ocarina-melody`                  | Public documentation + AI skills + PDFs                                                      | TypeScript | **6.0.x** | **VitePress 2 alpha**, `@sugarat/theme`, `vue 3.5`, `three`, `pagefind`, `vitepress-plugin-image-optimize`                                                               | `pnpm 11`, Node 26, `eslint 10`, `prettier 3.10`, `sass-embedded`                                                                                                                                                                          | GitHub Pages (`/ocarina/melody/`)          |   MIT   |
| `ocarina-symphony`                | The book you are reading                                                                     | Markdown   |     —     | **Hugo**, `hugo-book` theme, `pagefind`                                                                                                                                  | `tooling/check_llms.py`                                                                                                                                                                                                                    | GitHub Pages (`/ocarina/symphony/`)        |   MIT   |
| `@ocarina/dashboard`              | Dashboard of the runs                                                                        | TypeScript |  **5.9**  | No runtime dependency, Node 24+                                                                                                                                          | `tsc`, `prettier`, `node --test`                                                                                                                                                                                                           | npm, v**0.2.0**                            |   MIT   |

## Python early adopter

| Python 3.12+ feature                      | Use in Ocarina                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **PEP 695** (`class Foo[T]:`)             | Generic signatures everywhere (`TestSuite[Driver]`, `Watcher[Driver]`, `Test[Driver]`, `Result[T]`, `Ok[T]`, `Thunk[T]`, etc.)                   |
| **PEP 695 type aliases** (`type X = ...`) | Every alias: `type Result[T] = Ok[T] \| Fail`, `type Effect = Callable[[], None]`, `type Thunk[T] = Callable[[], T]`, `type Mode = Literal[...]` |
| **`TypeGuard`** (Python 3.10+)            | `is_ok`, `is_fail`, `is_test_result_ok`, `is_test_result_fail`, `is_test_result_skipped`                                                         |
| **`Self`** (3.11+)                        | Fluent returns from POMs, loggers, invariants                                                                                                    |
| **`@final`** (3.8+)                       | Locks critical classes (`Watcher`, `Test`, `TestCycle`, `ChainRunner`, `Ok`, `Fail`, …)                                                          |
| **`Unpack`** (3.11+)                      | `HumanizedDriver` signature in `ocarina-example`                                                                                                 |
| **`Protocol`** (3.8+)                     | `ScreenshotDriver`, `SupportsWrite[str]`                                                                                                         |
| **`Literal`** (3.8+)                      | All enums (`SeleniumCliStoreKeys`, `LOGGERS_CHOICES`, `Mode`)                                                                                    |
| **`Never`** (3.11+)                       | `_SilentArgumentParser.error` signature                                                                                                          |

> **Practical consequence**: every month, the `unstable_python_full_build.yml` workflow runs the tests on the next version of Python, still in the making (3.16 today). So Ocarina is ready the day it comes out. See [`../10-cicd/02-ocarina-workflows.md`](../10-cicd/02-ocarina-workflows.md)

## Node, pnpm, browsers

| Component        | Version used                                                                 | Where                                          |
| ---------------- | ---------------------------------------------------------------------------- | ---------------------------------------------- |
| **Node**         | `^24.x` (Igoristan), `^26.15.1` (Melody), `>=24` (dashboard)                 | `package.json#engines` of each project         |
| **pnpm**         | `11.x` (Igoristan, Melody), `11.x` (tests-workers)                           | `package.json#engines`, `packageManager`       |
| **Firefox**      | latest (via `browser-actions/setup-firefox`)                                 | CI of the examples                             |
| **geckodriver**  | **0.35.0** (CI `ocarina-example`), **0.36.0** (CI `ocarina-with-ai-example`) | Direct download from Mozilla's GitHub Releases |
| **chromedriver** | the one of `ubuntu-latest`, which goes with its Chrome                       | Already installed, in `$CHROMEWEBDRIVER`       |

## No dependencies

Ocarina **declares one runtime dependency** (`python-docx`). On purpose.

- Everything else (Selenium, Redis, dotenv, dogpile…) sits in the **user project**.
- Neither Selenium nor Playwright (added in `1.1.3`) is a runtime dep of Ocarina. Both sit in the _dev_ group&nbsp;—&nbsp;used by the framework's tests and shipped adapters, not by the library core itself.
- The only plugin that "costs" a dependency is `generate_docx_proof` (the only one pulling `python-docx`). If that plugin fails to import, the rest keeps running.

Melody, chapter "What is Ocarina?":

> The only external dependencies live in the post-execution plugins and if one of them doesn't fit, it can be removed without breaking anything else.

See [`../11-independence/02-auditability.md`](../11-independence/02-auditability.md) for the scope of that rule.
