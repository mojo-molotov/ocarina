---
title: "10.01 — Workflow summary matrix"
description: "The summary matrix of every CI workflow in the Ocarina ecosystem: repository, trigger, OS, stack and effect of each pipeline."
weight: 1
date: 2026-05-20
series: ["ci-cd"]
series_order: 1
---

# 10.01&nbsp;—&nbsp;Workflow summary matrix

> Synthetic overview of every ecosystem workflow.

## Recap

| Repo                      | Workflow                         | Trigger                                     | OS                                                                                        | Stack                                                                | Effect                                                                | Detail                                                           |
| ------------------------- | -------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `ocarina`                 | `main_ci.yml`                    | push/PR main, dispatch                      | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;3.14&nbsp;+&nbsp;3.15 (option 3.16-dev)    | uv, cached packages                                                  | style + tests + Allure history + site                                 | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `branch_ci.yml`                  | push feature/fix, dispatch                  | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                           | uv, cached packages                                                  | style + tests + coverage (non-gating)                                 | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `js_ci.yml`                      | push/PR on `js/`, dispatch                  | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;node&nbsp;24                                       | `npm ci --ignore-scripts`                                            | format + tests of the dashboard                                       | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `examples.yml`                   | push/PR on the examples or `src/`, dispatch | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;3&nbsp;examples                                    | `tooling/check-example.sh`                                           | installs and checks each example; real browsers on demand             | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `books.yml`                      | push/PR on `books/`, dispatch, called       | ubuntu                                                                                    | node&nbsp;26&nbsp;+&nbsp;pnpm&nbsp;11, Hugo                          | checks and builds the two books                                       | [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md) |
| `ocarina`                 | `pages.yml`                      | dispatch, called                            | ubuntu                                                                                    | concurrency group `pages`                                            | publishes the books, the demos and the test report                    | [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md) |
| `ocarina`                 | `release.yml`                    | dispatch only                               | ubuntu&nbsp;+&nbsp;windows                                                                | identity proven to PyPI and npm, no key                              | prepares a version, then publishes it                                 | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `unstable_python_full_build.yml` | cron (monthly), dispatch                    | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;**3.16-dev**                               | `uv sync --locked`                                                   | tests on the next version of Python                                   | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina-example`         | `main_ci.yml`                    | push/PR main, dispatch                      | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;3.14                                       | venv cache                                                           | check-coding-style                                                    | [`03-example-workflows.md`](03-example-workflows.md)             |
| `ocarina-example`         | `branch_ci.yml`                  | push feature/fix, dispatch                  | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                           | venv cache                                                           | check-coding-style                                                    | [`03-example-workflows.md`](03-example-workflows.md)             |
| `ocarina-example`         | `e2e.yml`                        | dispatch (env `OC`)                         | ubuntu&nbsp;+&nbsp;service `redis:8.x`&nbsp;+&nbsp;Firefox&nbsp;+&nbsp;geckodriver 0.35.0 | venv cache                                                           | full run, upload traces                                               | [`03-example-workflows.md`](03-example-workflows.md)             |
| `ocarina-with-ai-example` | `ai_proof_ci.yml`                | push main, PR, dispatch                     | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                           | venv cache                                                           | ruff format check + ruff check + mypy                                 | [`04-ai-workflows.md`](04-ai-workflows.md)                       |
| `ocarina-with-ai-example` | `ai_proof_e2e.yml`               | dispatch                                    | ubuntu&nbsp;×&nbsp;**firefox+chrome matrix**                                              | venv cache, geckodriver 0.36.0&nbsp;/&nbsp;auto-matched chromedriver | Heroku dyno warm-up, run, sed-filter ChromeDriver stacktraces, upload | [`04-ai-workflows.md`](04-ai-workflows.md)                       |
| `igoristan`               | `ci-pr.yml`                      | PR `**`, dispatch                           | ubuntu&nbsp;×&nbsp;node&nbsp;24&nbsp;+&nbsp;pnpm 11                                       | wireit                                                               | format check + lint + typecheck (parallelized)                        | [`05-igoristan-workflows.md`](05-igoristan-workflows.md)         |
| `igoristan`               | `deploy.yml`                     | push main, dispatch                         | ubuntu&nbsp;×&nbsp;node&nbsp;24&nbsp;+&nbsp;pnpm 11                                       | concurrency group `pages`                                            | `pnpm install --frozen-lockfile` + `pnpm build` + upload Pages        | [`05-igoristan-workflows.md`](05-igoristan-workflows.md)         |
| `tests-workers`           | _none_                           | &nbsp;—&nbsp;                               | &nbsp;—&nbsp;                                                                             | Vercel                                                               | `vercel deploy`                                                       | [`07-tests-workers-vercel.md`](07-tests-workers-vercel.md)       |

## Composite action

| Action           | Location                                            | Use                                                                                |
| ---------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `allure-history` | `ocarina/.github/actions/allure-history/action.yml` | Composite: Bun + Allure 3.9.0 + restore/save `history.jsonl` on a dedicated branch |

## Patterns

### PR workflows (light, auto)

```
ocarina/main_ci.yml                                       # python 3.14 + 3.15
ocarina/branch_ci.yml
ocarina/js_ci.yml
ocarina/examples.yml
ocarina/books.yml
ocarina-example/main_ci.yml
ocarina-example/branch_ci.yml
ocarina-with-ai-example/ai_proof_ci.yml
igoristan/ci-pr.yml
```

All run fast.

### _e2e_ workflows (heavy, manual)

```
ocarina-example/e2e.yml                                   # Redis + Firefox
ocarina-with-ai-example/ai_proof_e2e.yml                  # Firefox + Chrome (matrix)
```

Manual (`workflow_dispatch`). Spin up a Redis service or warm up Heroku. Download drivers. Launch browsers. Upload traces.

In the `ocarina` repository, `examples.yml` does the same for the three examples when you tick the `browsers` box.

### _deploy_ workflows (production)

```
igoristan/deploy.yml                                      # Pages
ocarina/pages.yml                                         # Pages
```

On push to main, deploys to GitHub Pages.

### Monthly workflows

```
ocarina/unstable_python_full_build.yml                    # 1st of month, 03:00 UTC
```

Monthly cron on Python 3.16, still in the making. Keeps Ocarina ready for the next Python release.

## Publishing a version

[`release.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/release.yml) publishes Ocarina to PyPI and npm, sets the tag, then puts the books online. But it never starts on its own: a person runs it by hand, and a pull request always stands between preparing and publishing (see [`02-ocarina-workflows.md`](02-ocarina-workflows.md)).

| All by hand                               | All automatic                                | What Ocarina does                                       |
| ----------------------------------------- | -------------------------------------------- | ------------------------------------------------------- |
| A forgotten step                          | A version published by accident              | A person decides, the workflow executes                 |
| A package built on a machine nobody knows | A change published without anyone reading it | The files checked in CI are the ones that get published |
| A publishing key on your disk             | A publishing key in GitHub                   | No key: a token that is only good for this run          |
