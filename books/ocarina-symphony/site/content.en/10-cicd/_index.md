---
title: "Chapter 10 — CI/CD across the whole ecosystem"
description: "The CI/CD of the whole Ocarina ecosystem: a summary table and the detailed workflows of each project."
weight: 11
date: 2026-05-20
tags: ["ci-cd"]
sidebar:
  open: true
---

# Chapter 10&nbsp;—&nbsp;CI/CD across the whole ecosystem

> Summary table of every CI workflow in the ecosystem.

## Outline

|  #  | File                                                             | Topic                                                                                        |
| :-: | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 01  | [`01-matrix.md`](01-matrix.md)                                   | Summary table of every workflow.                                                             |
| 02  | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             | `ocarina`: the eight workflows of the repository, from the tests to the release of a version |
| 03  | [`03-example-workflows.md`](03-example-workflows.md)             | `ocarina-example`: `main_ci.yml`, `branch_ci.yml`, `e2e.yml`                                 |
| 04  | [`04-ai-workflows.md`](04-ai-workflows.md)                       | `ocarina-with-ai-example`: `ai_proof_ci.yml`, `ai_proof_e2e.yml`                             |
| 05  | [`05-igoristan-workflows.md`](05-igoristan-workflows.md)         | `igoristan`: `ci-pr.yml`, `deploy.yml`                                                       |
| 06  | [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md) | The books and their site: `books.yml`, `pages.yml`                                           |
| 07  | [`07-tests-workers-vercel.md`](07-tests-workers-vercel.md)       | `tests-workers`: no GitHub CI, deployment handled directly by Vercel.                        |

## Overview

| Repo                                                       | Workflows                                                                                     | Total |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----: |
| `ocarina`                                                  | main_ci + branch_ci + js_ci + examples + books + pages + release + unstable_python_full_build |     8 |
| `ocarina-example` (comes with the example)                 | main_ci + branch_ci + e2e                                                                     |     3 |
| `ocarina-with-ai-example` (comes with the example)         | ai_proof_ci + ai_proof_e2e                                                                    |     2 |
| `ocarina-with-playwright-example` (comes with the example) | main_ci + branch_ci + e2e                                                                     |     3 |
| `igoristan`                                                | ci-pr + deploy                                                                                |     2 |
| `tests-workers`                                            | _none_ (delegated to Vercel)                                                                  |     0 |

\+ `ocarina/.github/actions/allure-history/action.yml`.

The three examples now live in `ocarina/examples/`. GitHub only runs the workflows at the root of a repository, so theirs are asleep as long as they stay there. They wake up when you copy an example to make it your own project. Until then, `examples.yml` is what checks the examples.

## Cross-cutting discipline

| Convention                             | Benefit                                                                                                                                                                                                    |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`workflow_dispatch` always present** | Every workflow can be launched manually                                                                                                                                                                    |
| **`.venv` / `node_modules` cache**     | Most of them cache the venv or the Node.js dependencies                                                                                                                                                    |
| **"matrix" strategy**                  | Duplicated workflows parallelized to test compatibility across multiple OSes and browsers: `ocarina` (ubuntu+windows). The others: ubuntu only (enough). `ocarina-with-ai-example`: Firefox+Chrome matrix. |
| **`fail-fast: false`**                 | `strategy: matrix` workflows don't short-circuit each other                                                                                                                                                |
| **Artifacts upload**                   | E2E tests upload everything they generate (`.screenshots/`, `.ocarina_logs/`, `.reports/`)                                                                                                                 |
| **`if: always()`**                     | Uploads aren't short-circuited on e2e test fail                                                                                                                                                            |
| **`environment:` for secrets**         | `OC` (examples), `github-pages` (site), `pypi` and `npm` (publishing)                                                                                                                                      |
| **`concurrency: pages`**               | Guards against race conditions                                                                                                                                                                             |
| **`defaults.run.shell: bash`**         | Cross-OS shell standardization                                                                                                                                                                             |

## Light on PR, heavy on manual

| Trigger                          | Load                                                           |
| -------------------------------- | -------------------------------------------------------------- |
| **push/PR**                      | Lint + typecheck + unit tests (fast)                           |
| **`workflow_dispatch`** (manual) | Full e2e (heavy)                                               |
| **Cron** (monthly)               | `unstable_python_full_build.yml` on Python 3.16, in the making |
