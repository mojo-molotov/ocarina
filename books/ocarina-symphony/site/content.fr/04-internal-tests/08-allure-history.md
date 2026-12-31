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
│ main_ci.yml (push/PR main, ou dispatch)                │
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
    - name: Setup Bun
      uses: oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6

    - name: Install Allure
      shell: bash
      run: bun add -g allure@3.9.0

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
        # Output dir, historyPath and categories come from allurerc.mjs.
        allure generate "${{ inputs.results-dir }}" \
          --output "${{ inputs.report-dir }}"

    - name: Save history
      shell: bash
      # … pousse le nouveau history.jsonl sur la branche allure-history …
```

1. **Setup Bun** (Bun installe `allure` plus vite que npm).
2. **Install Allure CLI** (`bun add -g allure@3.9.0`&nbsp;—&nbsp;le rapport «&nbsp;Awesome&nbsp;» d'Allure 3).
3. **Restore history**&nbsp;: clone la branche `allure-history` et recopie son `history.jsonl` à la racine du repo. Si la branche n'existe pas (premier run), `|| echo "⚠️ First run"` reste silencieux.
4. **Generate report**&nbsp;: `allure generate` (le dossier de sortie, le `historyPath` et les catégories proviennent tous d'`allurerc.mjs`&nbsp;—&nbsp;plus d'options `-o`/`--clean`&nbsp;; `--clean` a disparu avec Allure 3).
5. **Save history**&nbsp;: pousse le nouveau `history.jsonl` sur la branche `allure-history`.

> **Allure 2 → 3.** Jusqu'ici la pipeline épinglait `allure-commandline@2.41.0` et le rapport GitHub Pages restait figé sur l'ancienne interface d'Allure 2. Le mécanisme d'historisation a profondément changé d'une version majeure à l'autre&nbsp;: Allure 3 lit et complète un unique fichier `history.jsonl` (défini par `historyPath` dans `allurerc.mjs`) au lieu du dossier `history/` recopié à la main par Allure 2. La trend d'Allure 2 est incompatible avec le format JSONL&nbsp;: les tendances repartent de zéro au premier build Allure 3, puis se reconstituent au fil des runs suivants.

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
  if: ${{ !cancelled() && needs.allure-history.result == 'success' && github.ref == 'refs/heads/main' && github.event_name != 'pull_request' }}
  uses: ./.github/workflows/pages.yml
```

- Le rapport est publié **même si des tests ont échoué**. C'est justement ce jour-là qu'on veut le lire.
- Il ne l'est que depuis `main`, et jamais depuis une pull request.

Le rapport reste disponible 90 jours sur GitHub. `pages.yml` peut ainsi remettre en ligne un livre corrigé sans relancer les tests.

## `allurerc.mjs`

Avec Allure 3, le fichier `categories.json` dédié disparaît. La configuration&nbsp;—&nbsp;dossier de sortie, chemin de l'historique et catégories de failures&nbsp;—&nbsp;tient désormais dans un seul fichier `allurerc.mjs` que la CLI Allure charge. Les catégories sont reprises telles quelles de l'ancien `categories.json`&nbsp;: les `matchedStatuses` / `messageRegex` d'Allure 2 deviennent `matchers.statuses` / `matchers.message` (qui accepte une `RegExp`).

```javascript
// allurerc.mjs — configuration d'Allure 3.
export default {
  name: "Ocarina",
  output: "allure-report",
  historyPath: "./history.jsonl",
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

Le choix d'exporter un objet brut plutôt que `defineConfig` du paquet `allure` est délibéré&nbsp;: avec une installation globale (`bun add -g allure`), rien ne garantit que cet import se résolve depuis le fichier de config&nbsp;; s'en passer permet à la config de fonctionner aussi bien en CI qu'en local.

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
