---
title: "10.06 — ocarina-holy-book workflow"
description: "The Holy Book's single workflow, deploy.yml: on push to main, build VitePress then publish to GitHub Pages."
weight: 6
date: 2026-05-20
series: ["ci-cd"]
series_order: 6
---

# 10.06&nbsp;—&nbsp;`ocarina-holy-book` workflow

> A single workflow: `deploy.yml`. On push main&nbsp;→&nbsp;VitePress build →&nbsp;upload Pages.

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

## Analysis

### 1. `TZ: Europe/Paris`

```yaml
env:
  TZ: Europe/Paris
```

Forces the runner timezone to Europe/Paris. Dates rendered by VitePress ("_Last update: 05/18/2026 11h42_") are in Paris time, not UTC. Leaving it in UTC would cause mysterious date bugs.

### 2. `fetch-depth: 0`

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    fetch-depth: 0
    persist-credentials: false
```

`fetch-depth: 0` = full git clone (vs depth 1 by default).

VitePress (via the `@sugarat/theme`) reads the **Git log** to compute each page's "_Last update_" date. Without full history: VitePress only sees the last commit, every page would have the same date.

### 3. Actions pinned by SHA

```yaml
- uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
```

Every action in this workflow is pinned by SHA, including the official ones (prefixed with `actions/`), to mitigate Supply Chain Attack risks. The comment gives the matching version.

### 4. `--frozen-lockfile`

See [`05-igoristan-workflows.md`](05-igoristan-workflows.md)

### 5. `concurrency: pages, cancel-in-progress: false`

Prevents simultaneous deploys to GitHub Pages (race condition).

### 6. Checks before the build

`pnpm format-check`, `pnpm lint` and `pnpm typecheck` run before the build. If one of them fails, nothing is published.

## Build

```bash
pnpm build
# = vitepress build docs
```

VitePress produces:

- Static HTML per route (EN + FR).
- JS/CSS bundle.
- `pagefind/` search index.
- `llms.txt`, `llms-full*.txt`, Markdown pages, `.well-known/` and `skills/` (via the in-house plugins).
- PDFs copied from `pub/`.

Output: `docs/.vitepress/dist/`.

## Deployment

```yaml
- uses: actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf # v5.0.1
  with:
    path: ./docs/.vitepress/dist
    include-hidden-files: true
```

Without `include-hidden-files`, the action leaves out `.well-known/`.

```yaml
- id: deployment
  uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
```

## Final URL

https://mojo-molotov.github.io/ocarina-holy-book/

`/ocarina-holy-book` prefix configured in `config.mts#base`:

```typescript
const base =
  process.env.GITHUB_ACTIONS === "true" ? "/ocarina-holy-book/" : "/";
```

## PR _trigger_

```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:
```

`pull_request` is included. Every PR builds the site to verify nothing is broken, but doesn't deploy.

## No automated dynamic tests

The Holy Book has **no automated dynamic tests**. Tested manually.

## Cadences

| Trigger   | Frequency                      |
| --------- | ------------------------------ |
| Push main | On every commit merged to main |
| PR        | On every push to a PR          |
| Manual    | On demand                      |
