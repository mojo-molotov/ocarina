---
title: "10.01 — Matrice récapitulative des workflows"
description: "La matrice récapitulative de tous les workflows CI de l'écosystème Ocarina : dépôt, trigger, OS, stack et effet de chaque pipeline."
weight: 1
date: 2026-05-20
series: ["ci-cd"]
series_order: 1
---

# 10.01&nbsp;—&nbsp;Matrice récapitulative des workflows

> Vue d'ensemble synthétique de tous les workflows de l'écosystème.

## Récap.

| Dépôt                     | Workflow                         | Trigger                                      | OS                                                                                                  | Stack                                                          | Effet                                                                            | Détail                                                           |
| ------------------------- | -------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `ocarina`                 | `main_ci.yml`                    | push/PR main, dispatch                       | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;3.14&nbsp;+&nbsp;3.15 (option 3.16-dev)              | uv, paquets en cache                                           | style + tests + historique Allure + site                                         | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `branch_ci.yml`                  | push feature/fix, dispatch                   | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                                     | uv, paquets en cache                                           | style + tests + couverture (non bloquante)                                       | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `js_ci.yml`                      | push/PR sur `js/`, dispatch                  | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;node&nbsp;24                                                 | `npm ci --ignore-scripts`                                      | format + tests du dashboard                                                      | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `examples.yml`                   | push/PR sur les exemples ou `src/`, dispatch | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;3&nbsp;exemples                                              | `tooling/check-example.sh`                                     | installe et vérifie chaque exemple&nbsp;; vrais navigateurs à la demande         | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `books.yml`                      | push/PR sur `books/`, dispatch, appelé       | ubuntu                                                                                              | node&nbsp;26&nbsp;+&nbsp;pnpm&nbsp;11, Hugo                    | vérifie et construit les deux livres                                             | [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md) |
| `ocarina`                 | `pages.yml`                      | dispatch, appelé                             | ubuntu                                                                                              | concurrency group `pages`                                      | publie les livres, les démos et le rapport de tests                              | [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md) |
| `ocarina`                 | `release.yml`                    | dispatch seulement                           | ubuntu&nbsp;+&nbsp;windows                                                                          | identité prouvée à PyPI et npm, sans clé                       | prépare une version, puis la publie                                              | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina`                 | `unstable_python_full_build.yml` | cron&nbsp;(mensuel), dispatch                | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;**3.16-dev**                                         | `uv sync --locked`                                             | tests sur la prochaine version de Python                                         | [`02-ocarina-workflows.md`](02-ocarina-workflows.md)             |
| `ocarina-example`         | `main_ci.yml`                    | push/PR main, dispatch                       | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;3.14                                                 | venv cache                                                     | check-coding-style                                                               | [`03-example-workflows.md`](03-example-workflows.md)             |
| `ocarina-example`         | `branch_ci.yml`                  | push feature/fix, dispatch                   | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                                     | venv cache                                                     | check-coding-style                                                               | [`03-example-workflows.md`](03-example-workflows.md)             |
| `ocarina-example`         | `e2e.yml`                        | dispatch (env&nbsp;`OC`)                     | ubuntu&nbsp;+&nbsp;service&nbsp;`redis:8.x`&nbsp;+&nbsp;Firefox&nbsp;+&nbsp;geckodriver&nbsp;0.35.0 | venv cache                                                     | run complet, upload traces                                                       | [`03-example-workflows.md`](03-example-workflows.md)             |
| `ocarina-with-ai-example` | `ai_proof_ci.yml`                | push main, PR, dispatch                      | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                                     | venv cache                                                     | ruff&nbsp;format&nbsp;check +&nbsp;ruff&nbsp;check +&nbsp;mypy                   | [`04-ai-workflows.md`](04-ai-workflows.md)                       |
| `ocarina-with-ai-example` | `ai_proof_e2e.yml`               | dispatch                                     | ubuntu&nbsp;×&nbsp;**matrice&nbsp;firefox+chrome**                                                  | venv cache, geckodriver 0.36.0 /&nbsp;chromedriver auto-matché | warm-up Heroku&nbsp;dyno, run, filtrage sed des stacktraces ChromeDriver, upload | [`04-ai-workflows.md`](04-ai-workflows.md)                       |
| `igoristan`               | `ci-pr.yml`                      | PR `**`, dispatch                            | ubuntu&nbsp;×&nbsp;node&nbsp;24&nbsp;+&nbsp;pnpm 11                                                 | wireit                                                         | format&nbsp;check&nbsp;+&nbsp;lint&nbsp;+&nbsp;typecheck&nbsp;(parallélisés)     | [`05-igoristan-workflows.md`](05-igoristan-workflows.md)         |
| `igoristan`               | `deploy.yml`                     | push main, dispatch                          | ubuntu&nbsp;×&nbsp;node&nbsp;24&nbsp;+&nbsp;pnpm 11                                                 | concurrency group `pages`                                      | `pnpm install --frozen-lockfile` +&nbsp;`pnpm build` +&nbsp;upload&nbsp;Pages    | [`05-igoristan-workflows.md`](05-igoristan-workflows.md)         |
| `tests-workers`           | _aucun_                          | &nbsp;—&nbsp;                                | &nbsp;—&nbsp;                                                                                       | Vercel                                                         | `vercel deploy`                                                                  | [`07-tests-workers-vercel.md`](07-tests-workers-vercel.md)       |

## Action composite

| Action           | Localisation                                        | Usage                                                                                           |
| ---------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `allure-history` | `ocarina/.github/actions/allure-history/action.yml` | Composite&nbsp;: Bun +&nbsp;Allure 3.9.0 +&nbsp;restore/save `history.jsonl` sur branche dédiée |

## Patterns

### Workflows PR (légers, auto)

```
ocarina/main_ci.yml                                       # python 3.14 + 3.15
ocarina/branch_ci.yml
ocarina/js_ci.yml
ocarina/examples.yml
ocarina/books.yml
ocarina-example/main_ci.yml
ocarina-example/branch_ci.yml
ocarina-with-ai-example/ai_proof_ci.yml
igoristan/ci-pr.yml
```

Tous tournent rapidement.

### Workflows _e2e_ (gourmands, manuels)

```
ocarina-example/e2e.yml                                   # Redis + Firefox
ocarina-with-ai-example/ai_proof_e2e.yml                  # Firefox + Chrome (matrice)
```

On les lance à la main (`workflow_dispatch`). Ils démarrent Redis ou réveillent le serveur Heroku, installent les drivers, ouvrent les navigateurs, puis gardent les captures, les logs et les rapports.

Dans le dépôt `ocarina`, `examples.yml` fait la même chose pour les trois exemples quand on coche la case `browsers`.

### Workflows _deploy_ (production)

```
igoristan/deploy.yml                                      # Pages
ocarina/pages.yml                                         # Pages
```

Sur push main&nbsp;→&nbsp;GitHub Pages.

### Workflows mensuels

```
ocarina/unstable_python_full_build.yml                    # 1er du mois, 03:00 UTC
```

Une fois par mois, sur Python&nbsp;3.16, encore en préparation. Ocarina est ainsi prêt avant sa sortie.

## Publier une version

[`release.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/release.yml) publie Ocarina sur PyPI et npm, pose le tag, puis met les livres en ligne. Mais il ne part jamais tout seul&nbsp;: une personne le lance à la main, et une pull request sépare toujours la préparation de la publication (cf. [`02-ocarina-workflows.md`](02-ocarina-workflows.md)).

| Tout à la main                                          | Tout automatique                                     | Ce que fait Ocarina                                    |
| ------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| Une étape oubliée                                       | Une version publiée par accident                     | Une personne décide, le workflow exécute               |
| Un paquet fabriqué sur une machine qu'on ne connaît pas | Un changement publié sans que personne ne l'ait relu | Les fichiers vérifiés en CI sont ceux qui sont publiés |
| Une clé de publication sur son disque                   | Une clé de publication dans GitHub                   | Aucune clé&nbsp;: un jeton qui ne vaut que pour ce run |
