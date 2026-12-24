---
title: "09.01 — Stack VitePress + Sugar Theme + plugins maison"
description: "La stack du Holy Book : VitePress 2 alpha, le thème Sugar, des plugins maison et pagefind pour la recherche."
weight: 1
date: 2026-05-20
series: ["holy-book"]
series_order: 1
---

# 09.01&nbsp;—&nbsp;Stack VitePress + Sugar Theme + plugins maison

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

| Lib                                        | Rôle                                                      |
| ------------------------------------------ | --------------------------------------------------------- |
| `vitepress 2.0.0-alpha.21`                 | SSG framework, basé sur Vite                              |
| `@sugarat/theme`                           | Theme blog tier-1 (templates, sidebar auto, cover images) |
| `vue 3.5.48`                               | Requis par VitePress                                      |
| `vitepress-plugin-image-optimize`          | Optimisation des images au build                          |
| `pagefind 1.6.0`                           | Moteur de recherche statique (full-text, side-CDN)        |
| `sass-embedded`                            | Compile SCSS (utilisé par `@sugarat/theme`)               |
| Husky /&nbsp;lint-staged /&nbsp;commitlint | Mêmes outils que les autres dépôts (Conventional Commits) |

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

→ En CI (GitHub Actions)&nbsp;: base = `/ocarina-holy-book/` (préfixe GitHub Pages).  
→ En local&nbsp;: `/` (sert depuis la racine du _dev server_).

### 2. `locales` FR + EN

1. `root` (= EN)&nbsp;: default, sert depuis `/<page>`.
2. `fr`&nbsp;: sert depuis `/fr/<page>`.

### 3. Labels personnalisés (FR)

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

Traduction propre des éléments d'UI VitePress.

### 4. Plugins maison

```typescript
import { generateWellKnown } from "./plugins/well-known.ts";
import { generateSkills } from "./plugins/skills.ts";
import { generateManual } from "./plugins/manual.ts";
import { generateLlms } from "./plugins/llm.ts";
import { generatePub } from "./plugins/pub.ts";
import webpConfig from "./plugins/webp.ts";
```

| Plugin          | Rôle                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------- |
| `skills.ts`     | Publie `ai/skills/*/SKILL.md` et les fichiers `CLAUDE*.md`, et les répertorie dans `llms.txt` |
| `llm.ts`        | Génère `llms.txt`, les fichiers `llms-full*.txt` et la version Markdown de chaque page        |
| `manual.ts`     | Ajoute à la fin des fichiers `llms*.txt` les liens vers les projets voisins                   |
| `well-known.ts` | Génère les catalogues destinés aux agents dans `.well-known/`                                 |
| `pub.ts`        | Sert les PDFs depuis `pub/`                                                                   |
| `webp.ts`       | Convertit les images en WebP au build                                                         |

### 5. `blogTheme`

```typescript
import { blogTheme } from "./blog-theme.ts";
```

`@sugarat/theme`, wrappé dans `blog-theme.ts`, ajoute&nbsp;:

- Cards des articles sur la page d'accueil.
- Cover images via `head.meta.og:image`.
- Auto-sidebar.
- Pagination.

## Écosystème de plugins

### `llm.ts`

Génère au build&nbsp;:

1. **`llms.txt`**, index minimaliste pour les LLMs&nbsp;: URLs, descriptions courtes - https://llmstxt.org/
2. **`llms-full.txt`**&nbsp;: contenu complet en plaintext, scrappable d'un coup. `llms-full.en.txt` et `llms-full.fr.txt` se limitent à une seule langue.
3. **Une version Markdown de chaque page** (`/setup.md`, `/fr/setup.md`...), vers laquelle pointe `llms.txt`.

Ces fichiers permettent à un LLM (Claude, ChatGPT) qui visite le Holy Book de récupérer **toute la doc** en quelques appels HTTP.

### `manual.ts`

Ajoute une section «&nbsp;_Projets liés_&nbsp;» à la fin des fichiers `llms*.txt`. Elle oriente les LLMs vers ce précis quand une question dépasse le cadre du Holy Book.

### `well-known.ts`

Génère les catalogues grâce auxquels un agent découvre les skills&nbsp;:

- `.well-known/ard.json` et `.well-known/ai-catalog.json` ([ARD](https://agenticresourcediscovery.org/spec/)).
- `.well-known/agent-skills/index.json`.

Dans `config.mts`, `transformHead` signale les deux premiers dans le `<head>` de chaque page, ainsi que `llms.txt` et la version Markdown de la page.

### `pub.ts`

Sert les PDFs depuis `pub/ocarina-fr.pdf` et `pub/ocarina-en.pdf`&nbsp;:

- `https://.../ocarina-fr.pdf`
- `https://.../ocarina-en.pdf`

### `skills.ts`

Traverse `ai/skills/*/SKILL.md` et génère des pages publiques sous `/skills/<name>`. Permet de compléter la cartographie dans les ressources exposées, qui est comme une extension au `sitemap.xml` mais totalement dédiée aux LLMs.

### `webp.ts`

Optimisation des images&nbsp;: convertit les PNG/JPG en WebP au build, écrit les `<picture>` tags pour fallback.

## `docs/.vitepress/blog-theme.ts`

Configure `@sugarat/theme`&nbsp;:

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

- `locales`&nbsp;: dates, temps de lecture et libellés dans chaque langue.
- `search`&nbsp;: libellés et exclusions de Pagefind, un moteur de recherche **statique** (pas Algolia, pas de SaaS).
- `hotArticle: false`&nbsp;: pas de bloc «&nbsp;_articles populaires_&nbsp;».

Les réglages de la page d'accueil (`pageSize: 6`, `analysis: false`) se trouvent dans le frontmatter de chaque `index.md`&nbsp;: voir [`02-i18n.md`](02-i18n.md).

## `pagefind`

```json
"scripts": {
  "build": "vitepress build docs"
}
```

VitePress `build` invoque `vitepress build` qui&nbsp;:

1. Compile les Markdown en HTML.
2. Construit le bundle JS/CSS.
3. (via plugin Sugar) Lance `pagefind` qui indexe le HTML généré en `pagefind/` (CDN d'index statique).

Résultat&nbsp;: **documentation avec moteur de recherche 100% statique**, pas de backend.

## build

```bash
pnpm install
pnpm build              # → docs/.vitepress/dist/
```

Output&nbsp;: `docs/.vitepress/dist/`  
Contient HTML, assets, `pagefind/`, `llms.txt`, `llms-full*.txt`, les pages en Markdown, `.well-known/`, `skills/`, PDFs (copiés depuis `pub/`).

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
        with: { fetch-depth: 0, persist-credentials: false } # ← full clone (pour Last update auto)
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

1. **`fetch-depth: 0`**&nbsp;: full git clone&nbsp;—&nbsp;nécessaire pour que VitePress puisse calculer la date «&nbsp;_Last update_&nbsp;» de chaque page à partir du log Git.
2. **`TZ: Europe/Paris`**&nbsp;: tous les rendus de dates en heure de Paris (utile pour «&nbsp;_Dernière mise à jour&nbsp;: 18/05/2026 11h42_&nbsp;»).
3. **`concurrency: pages, cancel-in-progress: false`**&nbsp;: un seul deploy à la fois&nbsp;; le second attend (race condition).
4. **`include-hidden-files: true`**&nbsp;: sans cette option, l'action d'upload laisse `.well-known/` de côté.
