---
title: "09.06 — Public resources"
description: "The full table of public URLs exposed by the Melody, for humans, LLMs and scrapers."
weight: 6
date: 2026-05-20
series: ["ocarina-melody"]
series_order: 6
---

# 09.06&nbsp;—&nbsp;Public resources

> Full table of public URLs exposed by the Melody. For humans, LLMs, scrapers.

## Listing (potentially non-exhaustive)

| URL                                                                                        | Content                                       | Target audience          |
| ------------------------------------------------------------------------------------------ | --------------------------------------------- | ------------------------ |
| `https://mojo-molotov.github.io/ocarina/melody/`                                           | Home (EN)                                     | Human                    |
| `https://mojo-molotov.github.io/ocarina/melody/fr/`                                        | Home (FR)                                     | Human                    |
| `https://mojo-molotov.github.io/ocarina/melody/what-is-it`                                 | Article (EN)                                  | Human                    |
| `https://mojo-molotov.github.io/ocarina/melody/fr/what-is-it`                              | Article (FR)                                  | Human                    |
| ... (other doc pages in EN+FR)                                                             | ...                                           | Human                    |
| `https://mojo-molotov.github.io/ocarina/melody/llms.txt`                                   | Minimal index for LLMs                        | LLM                      |
| `https://mojo-molotov.github.io/ocarina/melody/llms-full.txt`                              | All content in plaintext                      | LLM, scraper             |
| `https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md`                                  | Full project rules                            | LLM, human (onboarding)  |
| `https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md`                             | Short project rules                           | LLM (context budget)     |
| `https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md`, `CLAUDE.playwright.md` | Rules specific to each driver                 | LLM                      |
| `https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf`                             | A4 PDF docs (EN)                              | Human (offline)          |
| `https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf`                             | A4 PDF docs (FR)                              | Human (offline)          |
| `https://mojo-molotov.github.io/ocarina/melody/skills/<name>`                              | AI skill page                                 | Human, LLM               |
| `https://mojo-molotov.github.io/ocarina/melody/assets/content/...`                         | Images, audio (article covers, illustrations) | Human (inline rendering) |

## `llms.txt` (emerging standard)

Spec: <https://llmstxt.org/> (proposed in 2024).

Typical format:

```
# The Melody of Ocarina

> Ocarina is a browser-testing framework. [...]

## Pages

- [What is Ocarina?](https://mojo-molotov.github.io/ocarina/melody/what-is-it.md): Why Ocarina exists [...]
- [First steps](https://mojo-molotov.github.io/ocarina/melody/setup.md): From an empty folder to a first run [...]
- ... (every page)

## Skills

- [understand-ocarina](https://mojo-molotov.github.io/ocarina/melody/skills/understand-ocarina/SKILL.md): [...]
- ... (every skill)
```

An `llms.txt` covers the pages under its own address: the one at the root is in English, the one under `/fr/` is in French.

An LLM visiting the site can **read `llms.txt` first** and know everything that exists.

## `llms-full.txt`

The **plain text** content of every page, concatenated. Lets an LLM (Claude, ChatGPT, etc.) fetch the docs in **a single HTTP fetch** rather than N fetches.

One file per language, about 85 KB each. The standard does not define this file: it is a common habit.

## `robots.txt`

```
# docs/public/robots.txt
User-agent: *
Allow: /

Sitemap: https://mojo-molotov.github.io/ocarina/melody/sitemap.xml
```

Everything is crawlable. No restriction on bots or LLMs. "_If you want to know, read, RTFM_." No captcha, no paywall.

## `.nojekyll`

```
# docs/public/.nojekyll
```

(Empty file.)

GitHub Pages uses Jekyll by default. Jekyll was converting files into HTML in a way that broke the skills. This disables it.

## `.spa`

```
# docs/public/.spa
```

VitePress artifact with no special interest, implementation detail.

## `favicon.ico` and `logo.png`

The `favicon.ico` shows in the browser tab. The `logo.png` appears in the banner, top-left (`@sugarat/theme`).

## LLM flow

```
1. GET /llms.txt                              → resource list
2. (option A) GET /llms-full.txt              → everything in one fetch
   (option B) GET /CLAUDE.md                  → compact rules
   (option C) GET /<page>                     → specific page
3. If question on internal mechanics:         → fetch Ocarina's source on GitHub
4. If question on usage:                      → fetch ocarina-example
5. If question on AI usage:                   → fetch ocarina-with-ai-example
```

## Melody reminder

The Melody (chapter "_Using Ocarina with AI_") lists the URLs in cleartext at the bottom:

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

A **public invitation** to LLMs: "_Here is what we expose for you, help yourselves._"

## Consistency with the political stance

See [`../11-independence/`](../11-independence/README.md)

The author wants AI to consume the docs. A deliberate choice:

- Rather than resisting LLM indexing (paywall, captcha, DRM), we invite.
- Rather than obscuring project rules ("_we don't share our CLAUDE.md_"), we publish.
- Rather than gatekeeping ("_sign up to access_"), we open everything (`robots: Allow: /`).

The embodiment of _Code is Law_ and _sovereign auditability_.
