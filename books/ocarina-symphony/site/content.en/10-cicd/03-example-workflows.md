---
title: "10.03 — ocarina-example workflows"
description: "The ocarina-example workflows: main_ci and branch_ci for lint and typecheck, and a manual e2e with a Redis service and Firefox."
weight: 3
date: 2026-05-20
series: ["ci-cd"]
series_order: 3
---

# 10.03&nbsp;—&nbsp;`ocarina-example` workflows

> See also [`../07-ocarina-example/11-ci.md`](../07-ocarina-example/11-ci.md)

These workflows ship with the example, in [`ocarina/examples/`](https://github.com/mojo-molotov/ocarina/tree/main/examples). They run once you make it your own repository. In `ocarina`, `examples.yml` is what checks the example (see [`02-ocarina-workflows.md`](02-ocarina-workflows.md)).

## Overview

| Workflow        | Trigger                        | OS                                                                                  | Effect                                                               | Note                 |
| --------------- | ------------------------------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------- |
| `main_ci.yml`   | push/PR main, dispatch         | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;3.14                                 | `make check-coding-style` (mypy + ruff).                             | Fast PR gate         |
| `branch_ci.yml` | push feature/fix, dispatch     | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                     | Same                                                                 | For working branches |
| `e2e.yml`       | `workflow_dispatch` (env `OC`) | ubuntu&nbsp;+&nbsp;Redis service&nbsp;+&nbsp;Firefox&nbsp;+&nbsp;geckodriver 0.35.0 | Full suite run + upload `.screenshots/` `.ocarina_logs/` `.reports/` | Manual only          |

## vs `ocarina/main_ci.yml`

| Aspect                  | `ocarina/main_ci.yml`              | `ocarina-example/main_ci.yml`                |
| ----------------------- | ---------------------------------- | -------------------------------------------- |
| **Unit tests**          | Yes (pytest + cram)                | **No**                                       |
| **Allure history**      | Yes                                | No                                           |
| **GitHub Pages deploy** | Yes (Allure report)                | No                                           |
| **OS matrix**           | Yes (ubuntu&nbsp;+&nbsp;windows)   | Yes (same)                                   |
| **Python matrix**       | 3.14 and 3.15, plus 3.16 on demand | 3.14, plus a version in the making on demand |

`ocarina` tests itself (unit tests) in CI. `ocarina-example` only runs static checks in CI; its e2e tests are fired on demand via `e2e.yml`.

## The Redis sidecar service

```yaml
services:
  redis:
    image: redis:8.8.0
    ports: [6379:6379]
    options: >-
      --health-cmd "redis-cli ping"
      --health-interval 10s
      --health-timeout 5s
      --health-retries 5
```

GitHub Actions "spins up" a Redis container _alongside_ the job. Reachable on `localhost:6379`. Healthcheck via `redis-cli ping`.

Tests can then use Redis for distributed locks (`OTP_SEND_LOCK_KEY`) without provisioning an external Redis.

## `environment: OC`

```yaml
e2e:
  runs-on: ubuntu-latest
  environment: OC
```

- Holds one secret, `IGOR_API_KEY`. The dashboard's username and password are written in clear in the workflow: the Igoristan is a demo site, and everybody knows them.
- Can require manual approval before running (useful when consuming quota).

The user dispatching the workflow must have access to the OC environment.

## Artifacts

```yaml
- name: Upload screenshots
  if: always()
  uses: actions/upload-artifact@v7
  with:
    name: screenshots # ... logs, reports
    path: ${{ github.workspace }}/.screenshots/
    retention-days: 30
    include-hidden-files: true
```

`if: always()`: upload even if the run failed. So you can inspect _why_ it failed. There are three archives, kept for 30 days:

1. `.screenshots/`: all screenshots.
2. `.ocarina_logs/`: `cycle/campaign/suite/test.log` log tree.
3. `.reports/`: plugin outputs (DOCX + JSON).

## venv cache hashed on pyproject

```yaml
- uses: actions/cache@v5
  with:
    path: .venv
    key: venv-${{ runner.os }}-py-${{ hashFiles('pyproject.toml') }}
```

`hashFiles('pyproject.toml')`: if `pyproject.toml` changes (new dep, bumped version), the cache key changes&nbsp;→&nbsp;cache miss →&nbsp;clean reinstall.

## `Setup Firefox`

```yaml
- name: Setup Firefox
  uses: browser-actions/setup-firefox@<commit-sha>
```

Public action that installs Firefox, which the `geckodriver` downloaded just before will drive.

_Version pinning_ by SHA is used everywhere for all non-official actions (not prefixed with `actions/`) to mitigate Supply Chain Attack risks.
