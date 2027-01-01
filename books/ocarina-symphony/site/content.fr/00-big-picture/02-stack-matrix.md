---
title: "00.02 — Matrice stack / responsabilité / licence"
description: "Matrice complète par projet : langage, version, stack principale, outillage, mode de distribution et licence."
weight: 2
date: 2026-05-20
series: ["big-picture"]
series_order: 2
tags: ["typage", "ci-cd"]
---

# 00.02&nbsp;—&nbsp;Matrice _stack /&nbsp;responsabilité /&nbsp;licence_

| Dépôt                             | Rôle                                                                                               | Langage    |  Version  | Stack principale                                                                                                                                                         | Stack outillage                                                                                                                                                                                                                             | Distribution                                     | Licence  |
| --------------------------------- | -------------------------------------------------------------------------------------------------- | ---------- | :-------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | :------: |
| `ocarina`                         | Framework de test e2e navigateur                                                                   | Python     | **3.14+** | `hatchling`, `python-docx` (seule dépendance d'exécution), `selenium` + `playwright` (dev seulement)                                                                     | `ruff` (ALL), `mypy` strict, `pytest`, `hypothesis`, `pytest-mypy-plugins`, `syrupy`, `prysk` (cram), `allure-pytest`, `pre-commit`, `build`                                                                                                | PyPI, v**1.4.0**                                 |   MIT    |
| `ocarina-example`                 | Suite canonique e2e contre l'Igoristan                                                             | Python     | **3.14+** | `ocarina == 1.4.0`, `selenium ≥ 4.47`, `python-dotenv`, `dogpile.cache`, `requests`, `redis`, `python-docx`                                                              | `ruff`, `mypy`, `pre-commit`                                                                                                                                                                                                                | Source uniquement                                |   MIT    |
| `ocarina-with-playwright-example` | La même suite, avec Playwright                                                                     | Python     | **3.14+** | `ocarina == 1.4.0`, `playwright ≥ 1.62`, et les mêmes bibliothèques                                                                                                      | `ruff`, `mypy`, `pre-commit`                                                                                                                                                                                                                | Source uniquement                                |   MIT    |
| `ocarina-with-ai-example`         | Suite e2e CURA Healthcare co-écrite par Claude Code                                                | Python     | **3.14+** | `ocarina == 1.4.0`, `selenium ≥ 4.47`                                                                                                                                    | `ruff`, `mypy`, `pre-commit`                                                                                                                                                                                                                | Source uniquement                                |   MIT    |
| `igoristan`                       | SUT public, application web volontairement chaotique                                               | TypeScript | **6.0.x** | **React 19.2**, **Vike 0.4** (SSG), **Vite 7.3**, **TailwindCSS 4**, `valibot`, `react-hook-form`, `react-dropzone`, `usehooks-ts`, `throttleit`, `lucide-react`, `uuid` | `pnpm 11`, **Node 24**, **`wireit`** (orchestrateur), `eslint 9` (flat), `prettier 3.9`, `husky`, `lint-staged`, `commitlint`, `commitizen`, `terser`, `rollup-plugin-visualizer`, `vite-plugin-compression`, `@qalisa/vike-plugin-sitemap` | GitHub Pages (`/igoristan/`)                     | _aucune_ |
| `tests-workers`                   | Backend OTP /&nbsp;Corsicadex pour exercer la **parallélisation** et les **tests avec appels API** | TypeScript | **5.9.3** | **Vercel Edge Functions** (`runtime: "edge"`), `@upstash/redis`, `otplib`, types `next` (`NextRequest`)                                                                  | `pnpm 11.x`, `@vercel/node` (types)                                                                                                                                                                                                         | Vercel&nbsp;: `https://tests-workers.vercel.app` |   ISC    |
| `ocarina-melody`                  | Documentation publique + skills IA + PDF                                                           | TypeScript | **6.0.x** | **VitePress 2 alpha**, theme `@sugarat/theme`, `vue 3.5`, `three`, `pagefind`, `sharp`                                                                                   | `pnpm 11`, Node 26, `eslint 10`, `prettier 3.10`, `sass-embedded`                                                                                                                                                                           | GitHub Pages (`/ocarina/melody/`)                |   MIT    |
| `ocarina-symphony`                | Le livre que vous lisez                                                                            | Markdown   |     —     | **Hugo**, thème `hugo-book`, `pagefind`                                                                                                                                  | `tooling/check_llms.py`                                                                                                                                                                                                                     | GitHub Pages (`/ocarina/symphony/`)              |   MIT    |
| `@ocarina/dashboard`              | Dashboard des runs                                                                                 | TypeScript |  **7.1**  | Aucune dépendance d'exécution, Node 26+                                                                                                                                  | `tsc`, `prettier`, `node --test`                                                                                                                                                                                                            | npm, v**0.3.8**                                  |   MIT    |

## Python early adopter

| Apport Python 3.12+                       | Utilisation dans Ocarina                                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PEP 695** (`class Foo[T]:`)             | Signature générique partout (`TestSuite[Driver]`, `Watcher[Driver]`, `Test[Driver]`, `Result[T]`, `Ok[T]`, `Thunk[T]`, etc.)                              |
| **PEP 695 type aliases** (`type X = ...`) | Tous les alias&nbsp;: `type Result[T] = Ok[T] \| Fail`, `type Effect = Callable[[], None]`, `type Thunk[T] = Callable[[], T]`, `type Mode = Literal[...]` |
| **`TypeGuard`** (Python 3.10+)            | `is_ok`, `is_fail`, `is_test_result_ok`, `is_test_result_fail`, `is_test_result_skipped`                                                                  |
| **`Self`** (3.11+)                        | Retours fluides des POMs, des loggers, des invariants                                                                                                     |
| **`@final`** (3.8+)                       | Verrouille les classes critiques (`Watcher`, `Test`, `TestCycle`, `ChainRunner`, `Ok`, `Fail`, …)                                                         |
| **`Unpack`** (3.11+)                      | Signature de `HumanizedDriver` côté `ocarina-example`                                                                                                     |
| **`Protocol`** (3.8+)                     | `ScreenshotDriver`, `SupportsWrite[str]`                                                                                                                  |
| **`Literal`** (3.8+)                      | Toutes les énumérations (`SeleniumCliStoreKeys`, `LOGGERS_CHOICES`, `Mode`)                                                                               |
| **`Never`** (3.11+)                       | Signature de `_SilentArgumentParser.error`                                                                                                                |

> **Conséquence pratique**&nbsp;: chaque mois, le workflow `unstable_python_full_build.yml` lance les tests sur la prochaine version de Python, encore en préparation (3.16 aujourd'hui). Ocarina est ainsi prêt le jour où elle sort. Voir [`../10-cicd/02-ocarina-workflows.md`](../10-cicd/02-ocarina-workflows.md)

## Node, pnpm, navigateurs

| Composant        | Version utilisée                                                             | Où                                                   |
| ---------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Node**         | `^24.x` (Igoristan), `^26.15.1` (Mélodie), `>=26` (dashboard)                | `package.json#engines` de chaque projet              |
| **pnpm**         | `11.x` (Igoristan, Mélodie), `11.x` (tests-workers)                          | `package.json#engines`, `packageManager`             |
| **Firefox**      | dernière (via `browser-actions/setup-firefox`)                               | CI des exemples                                      |
| **geckodriver**  | **0.35.0** (CI `ocarina-example`), **0.36.0** (CI `ocarina-with-ai-example`) | Téléchargement direct depuis GitHub Releases Mozilla |
| **chromedriver** | celui d'`ubuntu-latest`, qui va avec son Chrome                              | Déjà installé, dans `$CHROMEWEBDRIVER`               |

## Pas de dépendances

Le fait qu'Ocarina **ne déclare qu'une seule dépendance d'exécution** (`python-docx`) est un choix.

- Tout le reste (Selenium, Redis, dotenv, dogpile…) appartient au **projet utilisateur**.
- Ni Selenium ni Playwright (ajouté en `1.1.3`) n'est une dépendance d'exécution d'Ocarina&nbsp;: les deux sont dans le _groupe `dev`_ (utilisés par les tests et les adapters livrés, pas par le cœur de la lib).
- Le seul plugin qui «&nbsp;_coûte_&nbsp;» une dépendance est `generate_docx_proof` (le seul à utiliser `python-docx`). Si ce plugin échoue à s'importer, le reste tourne.

Ce point est revendiqué dans la Mélodie&nbsp;:

> Les seules dépendances externes sont dans les plugins post-exécution et si l'une d'elles ne passe pas, elle se retire sans que le reste ne casse.

Voir [`../11-independence/02-auditability.md`](../11-independence/02-auditability.md) pour la portée de cette règle.
