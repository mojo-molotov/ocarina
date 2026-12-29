---
title: "09.01 — VitePress + Sugar Theme + in-house plugins stack"
description: "The Holy Book stack: VitePress 2 alpha, the Sugar theme, in-house plugins and pagefind for search."
weight: 1
date: 2026-05-20
series: ["holy-book"]
series_order: 1
---

# 09.01&nbsp;—&nbsp;VitePress + Sugar Theme + in-house plugins stack

## `package.json`

```json
{
  "dependencies": {
    "@sugarat/theme": "0.5.34"
  },
  "devDependencies": {
    "@commitlint/config-conventional": "21.3.0",
    "@commitlint/cz-commitlint": "21.3.0",
    "@eslint/js": "10.0.1",
    "@types/node": "26.6.12",
    "commitizen": "4.3.2",
    "editorconfig": "4.0.3",
    "eslint": "10.17.0",
    "eslint-plugin-import-x": "4.20.4",
    "eslint-plugin-perfectionist": "5.14.0",
    "eslint-plugin-unused-imports": "4.4.1",
    "globals": "17.15.1",
    "husky": "9.1.7",
    "inquirer": "12.9.6",
    "is-ci": "4.1.0",
    "lint-staged": "17.7.1",
    "pagefind": "1.6.0",
    "prettier": "3.10.3",
    "sass-embedded": "1.99.0",
    "typescript": "6.0.3",
    "typescript-eslint": "8.77.0",
    "vitepress": "2.0.0-alpha.21",
    "vitepress-plugin-image-optimize": "1.5.1",
    "vue": "3.5.48"
  },
  "engines": {
    "node": "^26.15.1",
    "pnpm": "11.x"
  }
}
```

| Lib                               | Role                                                     |
| --------------------------------- | -------------------------------------------------------- |
| `vitepress 2.0.0-alpha.21`        | SSG framework, Vite-based                                |
| `@sugarat/theme`                  | First-class blog theme (templates, auto sidebar, covers) |
| `vue 3.5.48`                      | Required by VitePress                                    |
| `vitepress-plugin-image-optimize` | Build-time image optimization                            |
| `pagefind 1.6.0`                  | Static search engine (full-text, side-CDN)               |
| `sass-embedded`                   | Compiles SCSS (used by `@sugarat/theme`)                 |
| Husky / lint-staged / commitlint  | Same tools as the other repos (Conventional Commits)     |

## `docs/.vitepress/config.mts`

```typescript
import { defineConfig } from 'vitepress';
import path from 'path';
import fs from 'fs';

import { generateWellKnown } from './plugins/well-known.ts';
import { generateSkills } from './plugins/skills.ts';
import { generateManual } from './plugins/manual.ts';
import { generateLlms } from './plugins/llm.ts';
import { generatePub } from './plugins/pub.ts';
import { blogTheme } from './blog-theme.ts';
import webpConfig from './plugins/webp.ts';

const base = process.env.GITHUB_ACTIONS === 'true' ? '/ocarina-holy-book/' : '/';

export default defineConfig({
  locales: {
    root: {
      themeConfig: {
        outline: { label: 'Table of content' },
        lastUpdated: { text: 'Last update', formatOptions: { ... } },
        skipToContentLabel: 'Skip to content',
        sidebarMenuLabel: 'Related articles',
        returnToTopLabel: 'Return to top'
      },
      description: "Ocarina is Igor's automated web browser testing framework.",
      title: 'The Ocarina Holy Book',
      label: 'English',
      lang: 'en'
    },
    fr: {
      themeConfig: {
        outline: { label: 'Sommaire', level: [2, 3] },
        returnToTopLabel: 'Retour en haut de page',
        lastUpdated: { text: 'Dernière mise à jour ', formatOptions: { ... } },
        skipToContentLabel: 'Passer au contenu',
        sidebarMenuLabel: 'Voir aussi'
      },
      description: "Ocarina est le framework de test de navigateur web automatisé d'Igor.",
      title: "Le livre sacré d'Ocarina",
      label: 'Français',
      lang: 'fr'
    }
  },
  vite: { ... },
  transformHead({ page }) { ... },
  extends: blogTheme,
  ...
});
```

### 1. `base`

```typescript
const base =
  process.env.GITHUB_ACTIONS === "true" ? "/ocarina-holy-book/" : "/";
```

In CI (GitHub Actions): base = `/ocarina-holy-book/` (GitHub Pages prefix).
Locally: `/` (served from the dev server root).

### 2. `locales` FR + EN

1. `root` (= EN): default, served from `/<page>`.
2. `fr`: served from `/fr/<page>`.

### 3. Custom labels (FR)

```typescript
fr: {
  themeConfig: {
    outline: { label: 'Sommaire', level: [2, 3] },
    returnToTopLabel: 'Retour en haut de page',
    lastUpdated: { text: 'Dernière mise à jour ', formatOptions: { ... } },
    ...
  }
}
```

Clean translation of the VitePress UI strings.

### 4. In-house plugins

```typescript
import { generateWellKnown } from "./plugins/well-known.ts";
import { generateSkills } from "./plugins/skills.ts";
import { generateManual } from "./plugins/manual.ts";
import { generateLlms } from "./plugins/llm.ts";
import { generatePub } from "./plugins/pub.ts";
import webpConfig from "./plugins/webp.ts";
```

| Plugin          | Role                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------- |
| `skills.ts`     | Publishes `ai/skills/*/SKILL.md` and the `CLAUDE*.md` files, and lists them in `llms.txt` |
| `llm.ts`        | Generates `llms.txt`, the `llms-full*.txt` files and the Markdown version of each page    |
| `manual.ts`     | Adds the links to the neighbouring projects at the end of the `llms*.txt` files           |
| `well-known.ts` | Generates the agent catalogs under `.well-known/`                                         |
| `pub.ts`        | Serves PDFs from `pub/`                                                                   |
| `webp.ts`       | Converts images to WebP at build                                                          |

### 5. `blogTheme`

```typescript
import { blogTheme } from "./blog-theme.ts";
```

`@sugarat/theme`, wrapped in `blog-theme.ts`, adds:

- Article cards on the homepage.
- Cover images via `head.meta.og:image`.
- Auto-sidebar.
- Pagination.

## Plugin ecosystem

### `llm.ts`

Generates, at build:

1. **`llms.txt`**, a minimal index for LLMs: URLs, short descriptions&nbsp;—&nbsp;https://llmstxt.org/
2. **`llms-full.txt`**: full plaintext content, scrapable in one shot. `llms-full.en.txt` and `llms-full.fr.txt` hold a single language.
3. **A Markdown version of each page** (`/setup.md`, `/fr/setup.md`...), which `llms.txt` links to.

An LLM visiting the Holy Book can retrieve **all the docs** in a few HTTP calls.

### `manual.ts`

Adds a "_Related projects_" section at the end of the `llms*.txt` files. It points LLMs to this primer when a question goes beyond the Holy Book.

### `well-known.ts`

Generates the catalogs that let an agent discover the skills:

- `.well-known/ard.json` and `.well-known/ai-catalog.json` ([ARD](https://agenticresourcediscovery.org/spec/)).
- `.well-known/agent-skills/index.json`.

`transformHead`, in `config.mts`, announces the first two in each page's `<head>`, along with `llms.txt` and the page's Markdown version.

### `pub.ts`

Serves PDFs from `pub/ocarina-fr.pdf` and `pub/ocarina-en.pdf`:

- `https://.../ocarina-fr.pdf`
- `https://.../ocarina-en.pdf`

### `skills.ts`

Walks `ai/skills/*/SKILL.md` and generates public pages under `/skills/<name>`. Completes the map of exposed resources&nbsp;—&nbsp;like `sitemap.xml` but dedicated to LLMs.

### `webp.ts`

Image optimization: converts PNG/JPG to WebP at build, writes `<picture>` tags for fallback.

## `docs/.vitepress/blog-theme.ts`

Configures `@sugarat/theme`:

```typescript
const blogTheme = getThemeConfig({
  locales: { fr: { ... }, root: { ... } },
  search: { ... },
  author: 'Игорь Казанова',
  themeColor: 'el-blue',
  hotArticle: false,
  ...
});
```

- `locales`: dates, reading time and labels in each language.
- `search`: labels and exclusions for Pagefind, a **static** search engine (no Algolia, no SaaS).
- `hotArticle: false`: no "_popular articles_" block.

The homepage settings (`pageSize: 6`, `analysis: false`) are in the frontmatter of each `index.md`: see [`02-i18n.md`](02-i18n.md).

## `pagefind`

```json
"scripts": {
  "build": "vitepress build docs"
}
```

VitePress `build` invokes `vitepress build`, which compiles Markdown to HTML, builds the JS/CSS bundle, and (via the Sugar plugin) runs `pagefind`&nbsp;—&nbsp;indexing the generated HTML into `pagefind/`.

Result: **fully static search**, no backend.

## build

```bash
pnpm install
pnpm build              # → docs/.vitepress/dist/
```

Output: `docs/.vitepress/dist/`  
Contains HTML, assets, `pagefind/`, `llms.txt`, `llms-full*.txt`, the Markdown pages, `.well-known/`, `skills/`, PDFs (copied from `pub/`).

## `deploy.yml`

```yaml
name: Deploy Ocarina Holy Book

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:

env:
  TZ: Europe/Paris

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5a... # v7.0.1
        with: { fetch-depth: 0, persist-credentials: false } # ← full clone (for auto Last update)
      - uses: pnpm/action-setup@73e46992e... # v6.1.1
        with: { version: 11 }
      - uses: actions/setup-node@8fccf151e... # v7.2.0
        with: { node-version: 26, cache: "pnpm" }
      - run: pnpm install --frozen-lockfile
      - run: pnpm format-check
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm build
      - uses: actions/upload-pages-artifact@184611a94... # v5.0.1
        with: { path: ./docs/.vitepress/dist, include-hidden-files: true }

  deploy:
    if: github.repository_visibility != 'private' && github.event_name != 'pull_request'
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@368f82528... # v5.0.1
```

1. **`fetch-depth: 0`**: full git clone&nbsp;—&nbsp;VitePress needs full history to compute each page's "_Last update_" from Git log.
2. **`TZ: Europe/Paris`**: dates render in Paris time ("_Last update: 05/18/2026 11h42_").
3. **`concurrency: pages, cancel-in-progress: false`**: one deploy at a time; the second waits rather than canceling.
4. **`include-hidden-files: true`**: without it, the upload action leaves out `.well-known/`.
