---
title: "Chapitre 10 — CI/CD de tout l'écosystème"
description: "La CI/CD de tout l'écosystème Ocarina : tableau récapitulatif et détail des workflows de chaque projet."
weight: 11
date: 2026-05-20
tags: ["ci-cd"]
sidebar:
  open: true
---

# Chapitre 10&nbsp;—&nbsp;CI/CD de tout l'écosystème

> Tableau récapitulatif de tous les workflows CI de l'écosystème.

## Plan

|  #  | Fichier                                                          | Sujet                                                                                       |
| :-: | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 01  | [`01-matrix.md`](01-matrix.md)                                   | Tableau récapitulatif de tous les workflows.                                                |
| 02  | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             | `ocarina`&nbsp;: les huit workflows du dépôt, des tests à la publication d'une version      |
| 03  | [`03-example-workflows.md`](03-example-workflows.md)             | `ocarina-example`&nbsp;: `main_ci.yml`, `branch_ci.yml`, `e2e.yml`                          |
| 04  | [`04-ai-workflows.md`](04-ai-workflows.md)                       | `ocarina-with-ai-example`&nbsp;: `ai_proof_ci.yml`, `ai_proof_e2e.yml`                      |
| 05  | [`05-igoristan-workflows.md`](05-igoristan-workflows.md)         | `igoristan`&nbsp;: `ci-pr.yml`, `deploy.yml`                                                |
| 06  | [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md) | Les livres et leur site&nbsp;: `books.yml`, `pages.yml`                                     |
| 07  | [`07-tests-workers-vercel.md`](07-tests-workers-vercel.md)       | `tests-workers`&nbsp;: pas de CI GitHub, déploiement directement pris en charge par Vercel. |

## Vue d'ensemble

| Dépôt                                                     | Workflows                                                                                     | Total |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----: |
| `ocarina`                                                 | main_ci + branch_ci + js_ci + examples + books + pages + release + unstable_python_full_build |     8 |
| `ocarina-example` (fourni avec l'exemple)                 | main_ci + branch_ci + e2e                                                                     |     3 |
| `ocarina-with-ai-example` (fourni avec l'exemple)         | ai_proof_ci + ai_proof_e2e                                                                    |     2 |
| `ocarina-with-playwright-example` (fourni avec l'exemple) | main_ci + branch_ci + e2e                                                                     |     3 |
| `igoristan`                                               | ci-pr + deploy                                                                                |     2 |
| `tests-workers`                                           | _aucun_ (délégué à Vercel)                                                                    |     0 |

\+ `ocarina/.github/actions/allure-history/action.yml`.

Les trois exemples vivent maintenant dans `ocarina/examples/`. GitHub ne lance que les workflows placés à la racine d'un dépôt, donc les leurs dorment tant qu'ils sont là. Ils se réveillent quand on copie un exemple pour en faire son propre projet. En attendant, c'est `examples.yml` qui vérifie les exemples.

## Discipline transversale

| Convention                                  | Bénéfice                                                                                                                                                        |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`workflow_dispatch` toujours présent**    | Tous les workflows peuvent être lancés manuellement                                                                                                             |
| **Cache `.venv` /&nbsp;`node_modules`**     | La plupart gardent en cache le venv ou les dépendances Node.js                                                                                                  |
| **Stratégie "matrix"**                      | Le même job tourne plusieurs fois, avec des réglages différents. `ocarina` est testé sur Ubuntu et Windows, et `ocarina-with-ai-example` avec Firefox et Chrome |
| **`fail-fast: false`**                      | Quand un job de la matrice échoue, les autres vont jusqu'au bout                                                                                                |
| **Artifacts upload**                        | Les tests e2e gardent tout ce qu'ils produisent (`.screenshots/`, `.ocarina_logs/`, `.reports/`)                                                                |
| **`if: always()`**                          | Ces fichiers sont gardés même quand un test échoue, et c'est là qu'ils servent                                                                                  |
| **`environment:` pour gestion des secrets** | `OC` (exemples), `github-pages` (site), `pypi` et `npm` (publication)                                                                                           |
| **`concurrency: pages`**                    | Deux publications du site ne se marchent jamais dessus                                                                                                          |
| **`defaults.run.shell: bash`**              | Le même shell partout, y compris sous Windows                                                                                                                   |

## Léger en PR, lourd en manuel

| Trigger                          | Charge                                                           |
| -------------------------------- | ---------------------------------------------------------------- |
| **push/PR**                      | Lint + typecheck + tests unitaires (rapide)                      |
| **`workflow_dispatch`** (manuel) | e2e complet (gourmand)                                           |
| **Cron** (mensuel)               | `unstable_python_full_build.yml` sur Python 3.16, en préparation |
