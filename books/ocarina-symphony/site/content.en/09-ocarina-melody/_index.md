---
title: "Chapter 09 — Melody"
description: "The Melody, Ocarina's public documentation: VitePress in FR and EN, PDFs built by a script and 52 skills exposed to LLMs."
weight: 10
date: 2026-05-20
tags: ["ocarina-melody"]
sidebar:
  open: true
---

# Chapter 09&nbsp;—&nbsp;Melody

> Ocarina's public documentation. VitePress, FR + EN, PDFs built by a script, 52 _skills_ exposed to LLMs. URL: <https://mojo-molotov.github.io/ocarina/melody/>

## Outline

|  #  | File                                               | Topic                                                             |
| :-: | -------------------------------------------------- | ----------------------------------------------------------------- |
| 01  | [`01-stack-vitepress.md`](01-stack-vitepress.md)   | VitePress 2 alpha + @sugarat theme + in-house plugins + pagefind. |
| 02  | [`02-i18n.md`](02-i18n.md)                         | I18n FR/EN: page structure, conventions.                          |
| 03  | [`03-skills/`](03-skills/README.md)                | The 52 _skills_ exposed to AIs, grouped into families.            |
| 04  | [`04-claude-md.md`](04-claude-md.md)               | The four `CLAUDE*.md` files exposed on the site.                  |
| 05  | [`05-pdf-generation.md`](05-pdf-generation.md)     | FR/EN PDF generation via `prompts/generate-books/`.               |
| 06  | [`06-public-resources.md`](06-public-resources.md) | Table of public URLs (`llms.txt`, `llms-full.txt`, PDFs, etc.).   |

## Goals

The Melody **exists as much for humans as for LLMs**:

- Generates `llms.txt` / `llms-full.txt` at build (standards for exposing content to LLMs).
- Exposes `CLAUDE.md`, `CLAUDE.slim.md`, `CLAUDE.selenium.md` and `CLAUDE.playwright.md`.
- Serves the FR/EN PDFs.
- Documents 52 _skills_ accessible to tools like Claude Code.

The **practical embodiment** of "_AI is the bridge_" (cf. [`../01-philosophy/01-flip-the-problem.md`](../01-philosophy/01-flip-the-problem.md)).

## Ideology

> With AI, and tools like _Claude Code_, this bet grows stronger every day.
> The bridge between technical and non-technical people is no longer an abstraction layer.
>
> **It's AI itself. AI that works on raw data.**

The Melody operationalizes this bet. Without it, an LLM has to _guess_ how Ocarina works. With it, it _consults_ documentation written explicitly for it.

## Pages

```
docs/
├── index.md                                                      # Blog landing
├── what-is-it.md                                                 # What is Ocarina?
├── setup.md                                                      # First steps
├── scenarios-composability.md                                    # First scenarios
├── datasets-smoke-tests-setup-teardown-proxy-api-and-caching.md  # First jutsus
├── handling-flakiness.md                                         # First real-world hurdles
├── extensibility.md                                              # Extensibility
├── using-ocarina-with-ai.md                                      # Using Ocarina with AI
└── ocarina-symphony.md                                           # The Symphony of Ocarina
```

Each page also exists in FR (`docs/fr/`).

VitePress _frontmatter_ conventions:

```yaml
---
sticky: 1
# pagefind-indexed: false
description: ...
date: 2026-04-24
head:
  - - meta
    - property: og:image
      content: http://...
---
```

## Related reading

- Which concepts the doc pages revisit: [`../02-ocarina/`](../02-ocarina/README.md), [`../03-functional/`](../03-functional/README.md)
- The AI discipline documented in `using-ocarina-with-ai.md`: [`../08-ai-example/01-readme-and-rules.md`](../08-ai-example/01-readme-and-rules.md)
