---
title: "00.01 — Ecosystem cartography"
description: "The projects of the Ocarina ecosystem, the role of each one and the contracts that link them, shown in a single map."
weight: 1
date: 2026-05-20
series: ["big-picture"]
series_order: 1
tags: ["otp"]
---

# 00.01&nbsp;—&nbsp;Ecosystem cartography

The Ocarina ecosystem fits in **three public repositories** of the [`mojo-molotov`](https://github.com/mojo-molotov) GitHub account:

- [`ocarina`](https://github.com/mojo-molotov/ocarina) holds the framework, its dashboard, the three examples and the two books, so that they always go together;
- [`igoristan`](https://github.com/mojo-molotov/igoristan) is the site under test;
- [`tests-workers`](https://github.com/mojo-molotov/tests-workers) gives it its one-time codes.

Each project has its role:

| Role                               | Project                                                                                                                     | Form                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Framework**                      | `ocarina`                                                                                                                   | Python library on PyPI                            |
| **Dashboard**                      | `@ocarina/dashboard`, in `js/`                                                                                              | Static site that shows the runs                   |
| **Public System Under Test (SUT)** | `igoristan`                                                                                                                 | React + Vike SPA, GitHub Pages                    |
| **Coordination backend**           | `tests-workers`                                                                                                             | Vercel Edge API + Upstash Redis                   |
| **Example suites**                 | `ocarina-example` (canonical), `ocarina-with-playwright-example` (the same with Playwright), `ocarina-with-ai-example` (AI) | Python e2e suites that test the Igoristan or CURA |
| **Public documentation**           | `ocarina-melody`, `ocarina-symphony`                                                                                        | Two sites, EN + FR, with AI skills                |

## The big picture

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              OCARINA (BIG PICTURE)                              │
└─────────────────────────────────────────────────────────────────────────────────┘

   ┌──────────────────────────────┐         ┌──────────────────────────────────┐
   │  [PACKAGE]  ocarina          │ ──────► │  [PACKAGE]  ocarina-example      │
   │  Python framework 3.14+      │   pip   │  e2e suite against the Igoristan │
   │  ROP / DSL / orchestration   │ install │  (Selenium + Firefox + Redis)    │
   └──────────────────────────────┘         └──────────────────────────────────┘
            │  │                                       │  ▲   │
            │  │                                       │  │  uses
            │  │ pip install ocarina                   │  │  IGOR_API_KEY
            │  ▼                                       ▼  │   │
            │  ┌────────────────────────────────────┐  drives │
            │  │ [PACKAGE]  ocarina-with-ai-example │  ┌──────┴──────────────────┐
            │  │ e2e suite against CURA Healthcare  │  │ [WEBSITE]  igoristan    │
            │  │ Claude Code, 99% machine-written   │  │ React 19 + Vike         │
            │  └────────────────────────────────────┘  │ GitHub Pages            │
            │              │                           └──────┬──────────────────┘
            │              │ drives                           │ fetches OTP
            │              ▼                                  ▼
            │   ┌──────────────────────────────┐    ┌──────────────────────────────┐
            │   │ [WEBSITE]  CURA Healthcare   │    │ [BACKEND]  tests-workers     │
            │   │ Heroku, open-source PHP      │    │ Vercel Edge Functions        │
            │   └──────────────────────────────┘    │ + Upstash Redis              │
            │                                       │ /api/otp, /otp-history,      │
            │                                       │ /api/corsicadex              │
            │                                       └──────────────────────────────┘
            │                                                 ▲
            │                                                 │ x-api-key
            │                                                 │ (IGOR_API_KEY ≡ API_SECRET)
            │                                                 │
            │  pip install ocarina  ┌─────────────────────────┴───────────────────┐
            ├──────────────────────►│ [PACKAGE]  ocarina-with-playwright-example  │
            │                       │ The same suite against the Igoristan,       │
            │                       │ with Playwright instead of Selenium         │
            │                       └─────────────────────────────────────────────┘
            │
            │  generate_dashboard   ┌─────────────────────────────────────────────┐
            ├──────────────────────►│ [PACKAGE]  @ocarina/dashboard               │
            │                       │ A static site that shows the runs           │
            │                       └─────────────────────────────────────────────┘
            │
            ├──────────────────────────────────────┐
            ▼                                      ▼
   ┌──────────────────────────────┐ ┌──────────────────────────────┐
   │  [DOCS]  ocarina-melody      │ │  [DOCS]  ocarina-symphony    │
   │  VitePress EN + FR           │ │  Hugo EN + FR, this book     │
   │  AI skills, PDFs, llms.txt   │ │  AI skills, llms.txt         │
   │  GitHub Pages                │ │  GitHub Pages                │
   └──────────────────────────────┘ └──────────────────────────────┘
```

1. **`ocarina` → example suites**: plain pip dependency (`pip install ocarina`).
2. **Example suites → SUT (Igoristan / CURA)**: browser automation, with Selenium or Playwright.
3. **Igoristan suite ↔ `tests-workers`**: HTTP calls (OTP, Corsicadex). Shared secret: `IGOR_API_KEY` client-side ≡ `API_SECRET` server-side.

## Responsibilities

| Role                 | Contract                                                                                       | Constraint                                             |
| -------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Framework            | Ships the DSL, the orchestration, the driver pool, the reporters                               | Stays small, auditable, no hidden deps                 |
| Public SUT           | A deliberately chaotic playground (random errors, OTP, finicky forms)                          | Lives on GitHub Pages forever, no heavy backend        |
| Coordination backend | Coordinates workers on OTP, surfaces data for parallel tests                                   | Stateless code, state in Redis (Upstash)               |
| Example suites       | Show how Ocarina actually gets used&nbsp;—&nbsp;with Selenium, with Playwright, and with an AI | Public, runnable, complete, in CI                      |
| Documentation        | The why, the how, and the AI part                                                              | EN + FR, LLM-friendly files like `llms.txt`, plus PDFs |

## Three licenses

| License        | Repository                                                | Why                                                                                                           |
| -------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **MIT**        | `ocarina`, with its examples, its books and its dashboard | Anyone may copy, change and pass it on. Sovereign. See [`../11-independence/`](../11-independence/README.md). |
| **ISC**        | `tests-workers`                                           | Vercel Edge scaffold default. Kept as-is.                                                                     |
| _(unlicensed)_ | `igoristan`                                               | Public demo app. Treat it as WTFPL.                                                                           |

## Difficulties on purpose

Some things go wrong **on purpose**. These difficulties put the tests to the test:

- Igoristan's `useAuth` is _fake_: `Math.random() < 0.9` flunks the login _even with the right password_. Forces Ocarina to replay. See [`../05-igoristan/03-use-auth.md`](../05-igoristan/03-use-auth.md)
- `tests-workers` **drops the milliseconds** from the OTP timestamp (`.000Z`) on purpose, forcing delta-timing coordination. See [`../06-tests-workers/07-otp-coordination-flow.md`](../06-tests-workers/07-otp-coordination-flow.md)
- CURA Healthcare has **documented gaps** in `IDENTIFIED_GAPS.md`. The tests pointed at them fail _on purpose_ in this version of the AI suite. See [`../08-ai-example/05-security-gaps.md`](../08-ai-example/05-security-gaps.md)
- The `Math.random() < 0.3` knob on the `donkey-sausage-eater-detector` page exercises `match_page` (branching on random states). See [`../05-igoristan/02-routes.md`](../05-igoristan/02-routes.md)
- The Igoristan's _random-error_ page exercises `transient_errors` (Ocarina retry) by throwing random errors. The _chaotic form_ throws errors at random without breaking tests directly&nbsp;—&nbsp;that's the watchers' beat. And **random loading times** stress-test your flows against race conditions.

Those difficulties are the **whole point** of this SUT. A website that always works is useless when you're showing off a resilient testing framework.
