---
title: "01.04 — The project's political stance"
description: "How Ocarina is run: one maintained direction, no hype, no No-Code, no async, no company behind it, and what that changes in the repository."
weight: 4
date: 2026-05-20
series: ["philosophy"]
series_order: 4
tags: ["selenium"]
---

# 01.04&nbsp;—&nbsp;The project's political stance

> Ocarina's philosophy also governs **how the repo is run**: who decides, what gets refused, and what users can count on.

## 1. One direction, one maintainer

Ocarina is built and maintained by one person, and shared as it is. It has a direction, and the project isn't run by vote.

Practical consequences:

- **Contributions are judged on alignment.** A PR that works but pulls the project elsewhere gets closed.
- **No "democratic governance of code."** The project is explicitly sovereign.
- **Forking is the normal way to disagree.** The MIT license is there for that.

No contribution is excluded _a priori_. The **bar to clear** is _alignment_ with the direction.

## 2. Anti-hype

A trend is not a reason to change the framework.

- No "trendy" dependency without fundamental value. One runtime dependency (`python-docx`).
- The project builds on long-established ideas (ISTQB, ROP, λ-calculus).

## 3. Practice before theory

Ocarina's author calls a _slipologist_ someone who claims to "know everything" without ever practicing. The project's answer is to accept a technique only once it helps write or read real tests.

Practical consequences:

- No _event-driven programming_ as a new religion.
- No _declarative object-oriented_.
- No Rust "for the performance" (see [`03-kiss-and-complexity.md`](03-kiss-and-complexity.md)).

## 4. Anti No-Code, _Code is Law_

Code can be read, checked, versioned and moved. A No-Code platform takes that control away from its users, and their tests stay locked inside it.

Practical consequences:

- All Ocarina user code is Python. Auditable, copyable, runnable without any third-party platform.
- The framework is explicitly _portable_ without installation: "_In the most extreme cases: Ocarina doesn't need to be installed. Copy it, adapt it, run it._"
- No SaaS attached. No proprietary _cloud runner_.

## 5. Permanent refusal of `async`/`await`

The Melody (chapter "First jutsus"):

> Ocarina doesn't support `async`/`await` and never will.

Material justifications:

| Reason                              | Detail                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Selenium is synchronous             | No native `async` API. Any `async` on top would be a sterile wrapping layer.                                  |
| `requests`, `redis` are synchronous | The targeted ecosystem (HTTP, Redis, files) runs in sync at no cost.                                          |
| Readability                         | An `async` scenario forces `await` keywords in the middle. Breaks the visual grammar "open → act → close."    |
| Concurrency covered by threads      | `ThreadPoolExecutor` + `WebDriversPool` (`Semaphore`) cover the parallelization needs. No `asyncio` required. |
| Distributed locks via Redis         | For multi-process needs, Redis coordinates (`OTP_SEND_LOCK_KEY`, etc.). Not an event loop.                    |

## 6. No company behind it

Ocarina ships _under Igor Casanova's author name_. No commercial entity, no investors, no promise of support, no public roadmap. The repo is offered "as is" in the MIT sense.

In return, nobody can buy the project, change its terms to suit a business model, or shut down a service your tests depend on.

## 7. Refusal of “tricks/hacks” (on the AI project)

`ocarina-with-ai-example`'s `CLAUDE.md` spells out the discipline:

> **No tricks or hacks.** JS-clicks to skip hit-testing, lint suppressions to silence a rule, `time.sleep` to mask a race, `driver.implicitly_wait` to patch a timing bug. If a hack is genuinely the only option, document why no clean fix exists and mark it so a reader doesn't copy the pattern.

That's the **operational discipline** of the principles above, in a real suite.

A real example: a click on "_Logout_" raised `ElementClickInterceptedException`, and a JavaScript click made the test pass. It only hid the problem: the test had to wait until the link was truly clickable.

## Summary table

| Refusal                                         | Code mechanism                                | Link                                                                                                                                                                             |
| ----------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `async`/`await`                                 | Threads + `Semaphore` + Redis                 | [`../02-ocarina/10-infra/01-drivers-pool.md`](../02-ocarina/10-infra/01-drivers-pool.md), [`../07-ocarina-example/08-caches-locks.md`](../07-ocarina-example/08-caches-locks.md) |
| pytest plugin                                   | Integrated runner (`bootstrap`)               | [`../02-ocarina/11-opinionated/06-bootstrap-launcher.md`](../02-ocarina/11-opinionated/06-bootstrap-launcher.md)                                                                 |
| Textual DSL                                     | Embedded Python DSL                           | [`../02-ocarina/03-railway/`](../02-ocarina/03-railway/README.md)                                                                                                                |
| Reactive programming inside scenarios           | Cache + reserved keys                         | [`../07-ocarina-example/08-caches-locks.md`](../07-ocarina-example/08-caches-locks.md)                                                                                           |
| Silent `# noqa`                                 | Always explicit and local                     | `pyproject.toml#tool.ruff`                                                                                                                                                       |
| “Stylish” contributions                         | MIT model, _take it or fork it_               | &nbsp;—&nbsp;                                                                                                                                                                    |
| JS-click to bypass hit-testing                  | Clean polling                                 | [`../08-ai-example/`](../08-ai-example/README.md)                                                                                                                                |
| `time.sleep` to mask a race condition           | Explicit polling via `WebDriverWait`          | id.                                                                                                                                                                              |
| `driver.implicitly_wait` patched outside the FW | Handled only through the CLI `--wait-timeout` | [`../02-ocarina/11-opinionated/03-selenium-cli.md`](../02-ocarina/11-opinionated/03-selenium-cli.md)                                                                             |

## In short

Ocarina exists to solve concrete testing problems, and each of these refusals serves that purpose.

It also tells you what to read: the source rather than a changelog, the Melody rather than a marketing blog post. That's the auditability promise of [`../11-independence/02-auditability.md`](../11-independence/02-auditability.md)
