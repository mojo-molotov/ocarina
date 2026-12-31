---
title: "04.08 — Allure + action composite allure-history + déploiement GH Pages"
description: "Le rapport Allure d'Ocarina, généré à chaque CI, historisé sur une branche Git dédiée puis publié sur GitHub Pages."
weight: 8
date: 2026-05-20
series: ["tests-internes"]
series_order: 8
---

# 04.08&nbsp;—&nbsp;Allure + action composite `allure-history` + déploiement GH Pages

> Le rapport Allure est généré à chaque CI, _historisé_ sur une branche Git dédiée, puis _publié_ sur GitHub Pages. Live URL&nbsp;: <https://mojo-molotov.github.io/ocarina/allure-report/>.

## Pipeline

```
┌────────────────────────────────────────────────────────┐
│ main_ci.yml (sur main)                                 │
└──────────────────┬─────────────────────────────────────┘
                   ▼
   ┌───────────────────────────────────┐
   │ job : test                        │
   │  - matrix (ubuntu / windows × py) │
   │  - make test (cram + pytest)      │
   │  - upload-artifact allure-results │
   └───────────────┬───────────────────┘
                   ▼
   ┌───────────────────────────────────┐
   │ job : allure-history              │
   │  - download all allure-results    │
   │  - action composite locale :      │
   │       allure-history/action.yml   │
   │  - upload-artifact allure-report  │
   └───────────────┬───────────────────┘
                   ▼
   ┌───────────────────────────────────┐
   │ workflow : pages.yml (main)       │
   │   - construit les deux livres     │
   │   - récupère allure-report        │
   │   - actions/upload-pages-artifact │
   │   - actions/deploy-pages          │
   └───────────────────────────────────┘
```

## `allure-history`

`.github/actions/allure-history/action.yml`&nbsp;: action composite **locale** au repo (`uses: ./.github/actions/allure-history`).

```yaml
name: "Allure History Manager"
description: "Generate and save Allure reports with history"

inputs:
  branch-name:
    description: "Branch name to store history"
    required: true
  results-dir:
    description: "Directory containing allure results"
    default: "allure-results"
  report-dir:
    description: "Directory to generate allure report"
    default: "allure-report"

runs:
  using: "composite"
  steps:
    - name: Install Allure
      shell: bash
      run: npm ci --ignore-scripts --no-audit --no-fund --prefix "$GITHUB_ACTION_PATH"

    - name: Restore Allure history
      shell: bash
      run: |
        echo "📥 Restoring history..."
        rm -rf .allure-history-tmp
        git clone --depth=1 \
          --branch "${{ inputs.branch-name }}" \
          "https://x-access-token:${{ github.token }}@github.com/${{ github.repository }}.git" \
          .allure-history-tmp 2>/dev/null || echo "⚠️ First run (no history yet)"

        # Allure 3 keeps history in a single JSONL file (see allurerc.mjs
        # historyPath) instead of Allure 2's history/ folder. Restore it to the
        # repo root so `allure generate` reads and appends to it.
        if [ -f ".allure-history-tmp/history.jsonl" ]; then
          cp .allure-history-tmp/history.jsonl ./history.jsonl
        fi

    - name: Generate Allure report
      shell: bash
      run: |
        echo "📊 Generating report..."
        # The environments, the history and the categories come from allurerc.mjs.
        node "$GITHUB_ACTION_PATH/node_modules/allure/cli.js" generate "${{ inputs.results-dir }}" \
          --output "${{ inputs.report-dir }}"

    - name: Save history
      shell: bash
      # … pousse le nouveau history.jsonl sur la branche allure-history …
```

1. **Installer Allure**&nbsp;: `npm ci`, depuis le `package.json` posé à côté de l'action. Dependabot y suit la version, et `make generate-allure` utilise la même sur votre ordinateur.
2. **Restore history**&nbsp;: clone la branche `allure-history` et recopie son `history.jsonl` à la racine du repo. Si la branche n'existe pas (premier run), `|| echo "⚠️ First run"` reste silencieux.
3. **Generate report**&nbsp;: `allure generate` (le dossier de sortie, le `historyPath` et les catégories proviennent tous d'`allurerc.mjs`&nbsp;—&nbsp;plus d'options `-o`/`--clean`&nbsp;; `--clean` a disparu avec Allure 3).
4. **Save history**&nbsp;: pousse le nouveau `history.jsonl` sur la branche `allure-history`.

## Un environnement par machine

La CI lance chaque test sur deux systèmes et deux versions de Python. Sans étiquette, Allure prend ces quatre résultats pour **des reprises d'un seul test**, et n'en montre qu'un.

- `tests/conftest.py` étiquette chaque résultat avec son système (`os`) et son Python (`python`).
- `allurerc.mjs` lit ces étiquettes et crée un environnement par paire, «&nbsp;Linux · Python 3.14&nbsp;» par exemple. Un nouveau Python dans la matrice ne demande aucun changement.
- L'action finit par une vérification&nbsp;: un résultat sans environnement fait échouer le job.

Le rapport a alors un menu pour choisir l'environnement, et un graphique des problèmes par environnement.

## `allure-history-push`

```yaml
allure-history:
  ...
  concurrency:
    group: allure-history-push
    cancel-in-progress: false
```

Empêche **deux runs concurrents** de pousser sur `allure-history` en même temps.  
Le second attend. `cancel-in-progress: false`&nbsp;→&nbsp;on _ne_ cancel _pas_ un run en cours&nbsp;;&nbsp;on attend.

## La mise en ligne

GitHub remplace tout le site à chaque publication. Le rapport est donc publié avec les livres, par `pages.yml` (cf. [`../10-cicd/06-ocarina-melody-workflow.md`](../10-cicd/06-ocarina-melody-workflow.md))&nbsp;:

```yaml
pages:
  name: Site
  needs: allure-history
  if: ${{ !cancelled() && needs.allure-history.result == 'success' && github.ref == 'refs/heads/main' }}
  uses: ./.github/workflows/pages.yml
```

- Le rapport est publié **même si des tests ont échoué**. C'est justement ce jour-là qu'on veut le lire.
- Il ne l'est que depuis `main`. Ailleurs, sur une pull request par exemple, les tests tournent et n'envoient rien&nbsp;: personne ne le lirait.

Le rapport reste disponible 90 jours sur GitHub. `pages.yml` peut ainsi remettre en ligne un livre corrigé sans relancer les tests.

## `allurerc.mjs`

La configuration tient dans un seul fichier, `allurerc.mjs`, que la CLI d'Allure charge&nbsp;:

```javascript
// allurerc.mjs — configuration d'Allure 3.
export default {
  name: "Ocarina",
  output: "allure-report",
  historyPath: "./history.jsonl",
  historyLimit: 20,
  environments, // read from the labels of the results
  // … les variables du run, les graphiques et la lecture des résultats …
  plugins: {
    awesome: {
      options: { reportName: "Ocarina" },
    },
  },
  categories: {
    rules: [
      { name: "Test defects", matchers: { statuses: ["broken"] } },
      {
        name: "Invariant violations",
        matchers: {
          statuses: ["failed"],
          message: /.*InvariantViolationError.*/,
        },
      },
      {
        name: "Assertion errors",
        matchers: { statuses: ["failed"], message: /.*AssertionError.*/ },
      },
      { name: "Skipped", matchers: { statuses: ["skipped"] } },
    ],
  },
};
```

Exporter un objet brut plutôt que `defineConfig` du paquet `allure` est délibéré&nbsp;: rien ne garantit que cet import se résolve depuis la racine du dépôt.

```makefile
.PHONY: test
test: cram-test
	$(RUN) pytest --alluredir=$(ALLURE_RESULTS) -vv --hypothesis-show-statistics -n auto --maxprocesses 4 --dist loadfile
```

La cible `make test` ne copie plus `categories.json` dans les résultats&nbsp;: les catégories sont embarquées dans `allurerc.mjs`. Allure s'en sert pour ranger les failures dans la catégorie correspondante du rapport HTML.

## Statuts

| Statut    | Sens                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------- |
| `passed`  | Le test est passé.                                                                                            |
| `failed`  | Le test a échoué (assertion /&nbsp;invariant). Catégorie&nbsp;: "Invariant violations" ou "Assertion errors". |
| `broken`  | Le test a planté avant de pouvoir vérifier quoi que ce soit. Catégorie&nbsp;: "Test defects".                 |
| `skipped` | Le test n'a pas tourné. Catégorie&nbsp;: "Skipped".                                                           |

## Navigation

```
https://mojo-molotov.github.io/ocarina/allure-report/

  ├─ Results             (tous les tests, rangés par fichier)
  ├─ Categories          (Test defects, Invariant violations, Assertion errors, Skipped)
  ├─ Quality Gates       (vide : aucun seuil n'est fixé)
  ├─ Global Attachments  (vide)
  └─ Global Errors       (vide)
```

Dans «&nbsp;_Results_&nbsp;», des filtres gardent les tests d'un tag, les tests instables, ou ceux dont le résultat vient de changer. Ce dernier filtre a besoin de l'historique&nbsp;: sans lui, Allure n'a rien à comparer.

Attention au compteur «&nbsp;_Retried_&nbsp;»&nbsp;: chaque test tourne sur deux systèmes et deux versions de Python, et Allure compte ces exécutions en plus comme des rejeux.
