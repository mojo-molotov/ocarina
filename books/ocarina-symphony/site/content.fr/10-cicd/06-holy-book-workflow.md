---
title: "10.06 — Workflow ocarina-holy-book"
description: "Le workflow unique du Holy Book, deploy.yml : sur push main, build VitePress puis publication sur GitHub Pages."
weight: 6
date: 2026-05-20
series: ["ci-cd"]
series_order: 6
---

# 10.06&nbsp;—&nbsp;Workflow `ocarina-holy-book`

> Un seul workflow&nbsp;: `deploy.yml`. Sur push main&nbsp;→&nbsp;build VitePress →&nbsp;upload Pages.

## Code

```yaml
name: Deploy Ocarina Holy Book

on:
  push:
    branches:
      - main
  pull_request:
    branches:
      - main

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
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false

      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
        name: Install pnpm
        with:
          version: 11

      - name: Use Node.js
        uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 26
          cache: "pnpm"

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Format check
        run: pnpm format-check

      - name: Lint
        run: pnpm lint

      - name: Typecheck
        run: pnpm typecheck

      - name: Build blog project
        run: |
          echo ${{ github.workspace }}
          pnpm build

      - name: Upload artifact
        uses: actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf # v5.0.1
        with:
          path: ./docs/.vitepress/dist
          # The skill catalogues live in .well-known, which the action leaves out by default.
          include-hidden-files: true

  deploy:
    if: github.repository_visibility != 'private' && github.event_name != 'pull_request'
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
```

## Analyse

### 1. `TZ: Europe/Paris`

```yaml
env:
  TZ: Europe/Paris
```

Force la timezone du runner à Europe/Paris.  
Les dates rendues par VitePress («&nbsp;_Last update: 18/05/2026 11h42_&nbsp;») sont à l'heure de Paris, pas en UTC.

L'auteur habitant à Palneca, laisser en UTC provoquerait des bugs de fuseaux horaires mystérieux.

### 2. `fetch-depth: 0`

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    fetch-depth: 0
    persist-credentials: false
```

`fetch-depth: 0` = full git clone (vs depth 1 par défaut).

VitePress (via le theme `@sugarat/theme`) lit le **Git log** pour calculer la date «&nbsp;_Last update_&nbsp;» de chaque page. Sans full history&nbsp;:&nbsp;VitePress ne voit que le dernier commit, toutes les pages auraient la même date.

### 3. Actions épinglées par SHA

```yaml
- uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
```

Toutes les actions de ce workflow sont épinglées par SHA, y compris les officielles (préfixées par `actions/`), pour limiter les risques de _Supply Chain Attack_. Le commentaire indique la version correspondante.

### 4. `--frozen-lockfile`

Cf. [`05-igoristan-workflows.md`](05-igoristan-workflows.md)

### 5. `concurrency: pages, cancel-in-progress: false`

Empêche les deploys simultanés vers GitHub Pages (race condition).

### 6. Vérifications avant le build

`pnpm format-check`, `pnpm lint` et `pnpm typecheck` passent avant le build. Si l'une de ces vérifications échoue, rien n'est publié.

## Build

```bash
pnpm build
# = vitepress build docs
```

VitePress produit&nbsp;:

- HTML statique par route (EN + FR).
- Bundle JS/CSS.
- Index `pagefind/` pour la recherche.
- `llms.txt`, `llms-full*.txt`, pages en Markdown, `.well-known/` et `skills/` (via les plugins maison).
- PDFs copiés depuis `pub/`.

Output&nbsp;: `docs/.vitepress/dist/`.

## Déploiement

```yaml
- uses: actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf # v5.0.1
  with:
    path: ./docs/.vitepress/dist
    include-hidden-files: true
```

Sans `include-hidden-files`, l'action laisse `.well-known/` de côté.

```yaml
- id: deployment
  uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
```

## URL finale

https://mojo-molotov.github.io/ocarina-holy-book/

Préfixe `/ocarina-holy-book` configuré dans `config.mts#base`&nbsp;:

```typescript
const base =
  process.env.GITHUB_ACTIONS === "true" ? "/ocarina-holy-book/" : "/";
```

## _Trigger_ des PR

```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:
```

Le `pull_request` est inclus&nbsp;!  
Chaque PR _build_ aussi le site (pour tester que la compilation n'est pas cassée).

Mais les PR ne _deploy_ pas.

## Aucun test dynamique auto

Le Holy Book n'a **pas de tests dynamiques automatisés**.  
Il est testé manuellement.

## Cadences

| Trigger   | Fréquence                         |
| --------- | --------------------------------- |
| Push main | À chaque commit fusionné sur main |
| PR        | À chaque push sur PR              |
| Manuel    | À la demande                      |
