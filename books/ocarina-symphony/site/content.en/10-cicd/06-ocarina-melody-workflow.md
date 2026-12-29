---
title: "10.06 — The books and their site"
description: "How the two books are checked, built and published with the test report, on a single GitHub Pages site."
weight: 6
date: 2026-05-20
series: ["ci-cd"]
series_order: 6
---

# 10.06&nbsp;—&nbsp;The books and their site

> Two workflows in the `ocarina` repository: [`books.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/books.yml) checks and builds the two books, [`pages.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/pages.yml) publishes them.

## One site for everything

GitHub Pages gives **one site per repository**, and replaces it entirely each time. So the two books, the test report and the dashboard demos are published together:

| Address                   | Content                 |
| ------------------------- | ----------------------- |
| `/ocarina/`               | The front page          |
| `/ocarina/melody/`        | The Melody of Ocarina   |
| `/ocarina/symphony/`      | The Symphony of Ocarina |
| `/ocarina/allure-report/` | The tests of Ocarina    |
| `/ocarina/demos/`         | Sample dashboards       |

Publishing one of them alone would delete all the others. That is why no other workflow publishes the site.

## `books.yml`

It runs on each push and pull request that touches `books/`. Other workflows call it too, so that there is a single way to build a book.

For The Melody: format, lint, types, the check of the skills, their tests, then the VitePress build. For The Symphony: Hugo, the Pagefind index, then the minified pages. If a check fails, nothing is built.

Four details matter:

- **`fetch-depth: 0`**: the date at the bottom of a page is the date of its last commit. Without the whole history, every page would have the same one.
- **`TZ: Europe/Paris`**: otherwise these dates would be in UTC.
- **`include-hidden-files: true`**: without it, `.well-known/` stays behind, and AI agents no longer find the skills.
- **Hugo's checksum**: the downloaded file must be exactly the expected one.

## `pages.yml`

It publishes the books **of the last release**, not those of the last commit: a reader never learns a feature that they can't install yet. The links to the code lead to that release too.

A typo can't always wait for a release. Run by hand with `main`, the workflow publishes the books as they are now.

## Actions pinned by SHA

```yaml
- uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
```

A tag can be moved to other code, a SHA can't. In these workflows, every action is pinned this way, the official ones included. The comment gives the version.
