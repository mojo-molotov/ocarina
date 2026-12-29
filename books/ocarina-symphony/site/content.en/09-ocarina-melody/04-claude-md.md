---
title: "09.04 — CLAUDE.md and CLAUDE.slim.md"
description: "CLAUDE.md and CLAUDE.slim.md: the project-context files published by the Melody so an LLM can fetch the docs without cloning the repo."
weight: 4
date: 2026-05-20
series: ["ocarina-melody"]
series_order: 4
---

# 09.04&nbsp;—&nbsp;`CLAUDE.md` and `CLAUDE.slim.md`

> The Melody **actively publishes** the `CLAUDE.md` files. This lets an LLM fetch the project's docs without going through the repo.

## The four files

```
ai/
├── CLAUDE.md             # full version (rules + project layout)
├── CLAUDE.slim.md        # short version (rules only)
├── CLAUDE.selenium.md    # rules for Selenium
└── CLAUDE.playwright.md  # rules for Playwright
```

`CLAUDE.selenium.md` and `CLAUDE.playwright.md` hold what depends on the driver: how to wait for an element, write a selector, submit a form. `setup-environment` adds the right one after the rules.

## Public URLs

```
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.playwright.md
```

The slim one is what the agent reads by default. It opens the full one when a short rule isn't enough. If the two disagree, the full one wins.

## Slim/Full differences

| Aspect                    | `CLAUDE.md`        | `CLAUDE.slim.md`    |
| ------------------------- | ------------------ | ------------------- |
| Volume                    | Nearly 1,000 lines | Less than 200 lines |
| Rules                     | ✅ all             | ✅ all              |
| Detailed justifications   | ✅                 | ❌                  |
| Past examples (expertise) | ✅                 | ❌                  |
| Project organization      | ✅                 | ❌                  |
| Technical hierarchy       | ✅                 | ❌                  |
| PR conventions            | ✅                 | ❌                  |
| Expected CI shape         | ✅                 | ❌                  |

## Right file at the right time

```
Onboarding (first contact with the project)  →  CLAUDE.md  (read all)
Normal run (just apply rules)                 →  CLAUDE.slim.md (save tokens)
PR review                                     →  CLAUDE.md (justifications)
Deep audit                                    →  CLAUDE.md (everything)
```

## `CLAUDE.md`

Its sections, in broad strokes:

1. **Driver adapter**: Selenium or Playwright, and where to find what depends on it.
2. **Project-shaped documents**: the documents expected in a project (spec, test strategy, known defects).
3. **Project philosophy**: "_No tricks or hacks_", "_Teach the pattern, not the symptom_".
4. **Engagement profile**: what the rules allow by default, and how to tighten them at a client's.
5. **Ocarina hierarchy** and **Test strategy patterns**: how to arrange the tests.
6. **Running tests**, **Reports and screenshots**: run the tests, find what they produced.
7. **Scenario fragments**, **Data-driven tests**, **Conventions**: write the scenarios.
8. **Hard-won rules**: the lessons of past failures.
9. **Dev setup**, **CI workflows**, **PR descriptions**.

## `CLAUDE.slim.md`

Just the **rules** (no detailed justifications, no examples):

```markdown
# Ocarina Test Suite — Claude Context (slim)

## Philosophy

- **No tricks or hacks.** [...]
- **Teach the pattern, not the symptom.** [...]

## Evidence and verification

- **Verify SUT behaviour — don't theorise.** [...]
- **Forbidden workarounds for hypothesised behaviour:** [...]
- **Evidence is local — re-derive for every new question.** [...]
```

Each rule takes a few lines (cut here).

## Why expose to LLMs

| Without public exposure                                                       | With exposure                       |
| ----------------------------------------------------------------------------- | ----------------------------------- |
| An LLM has to clone the repo to read the CLAUDE.md                            | Canonical URL → a single `WebFetch` |
| No "_offline_" discovery (a user asking an Ocarina question without the repo) | The LLM can read the docs directly  |
| Hard for LLM search engines to index                                          | Naturally indexed                   |

## The _user doc_ vs _LLM doc_ distinction

| Doc                                              | Audience      | Format                              |
| ------------------------------------------------ | ------------- | ----------------------------------- |
| Melody (`/setup`, `/scenarios-composability`, …) | Human         | Prose, examples, illustrations      |
| `CLAUDE.md`                                      | LLM (+ human) | Dry rules, condensed justifications |
| `skills/*/SKILL.md`                              | LLM           | Operational recipes                 |

Three audiences, three formats. The Melody serves all three&nbsp;—&nbsp;the **practical embodiment** of "_AI is the bridge_".

## "_Canonical resources_" pattern

URLs are stable:

```
https://mojo-molotov.github.io/ocarina/melody/llms.txt
https://mojo-molotov.github.io/ocarina/melody/llms-full.txt
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf
```

Documented in the Melody (chapter "_Using Ocarina with AI_"), at the end:

> ## Exposed resources
>
> - https://mojo-molotov.github.io/ocarina/melody/llms.txt
> - https://mojo-molotov.github.io/ocarina/melody/llms-full.txt
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.playwright.md
> - https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
> - https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf
