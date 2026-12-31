---
title: "04.08 — Allure + composite action allure-history + GH Pages deploy"
description: "Ocarina's Allure report, generated on every CI run, versioned on a dedicated Git branch and published to GitHub Pages."
weight: 8
date: 2026-05-20
series: ["internal-tests"]
series_order: 8
---

# 04.08&nbsp;—&nbsp;Allure + composite action `allure-history` + GH Pages deploy

> The Allure report gets generated on every CI, _archived_ on a dedicated Git branch, then _published_ on GitHub Pages. Live URL: <https://mojo-molotov.github.io/ocarina/allure-report/>.

## Pipeline

```
┌────────────────────────────────────────────────────────┐
│ main_ci.yml (on main)                                  │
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
   │  - local composite action:        │
   │       allure-history/action.yml   │
   │  - upload-artifact allure-report  │
   └───────────────┬───────────────────┘
                   ▼
   ┌───────────────────────────────────┐
   │ workflow: pages.yml (main)        │
   │   - builds the two books          │
   │   - gets allure-report            │
   │   - actions/upload-pages-artifact │
   │   - actions/deploy-pages          │
   └───────────────────────────────────┘
```

## `allure-history`

`.github/actions/allure-history/action.yml`: composite action **local** to the repo (`uses: ./.github/actions/allure-history`).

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
      # … pushes the new history.jsonl to the allure-history branch …
```

1. **Install Allure**: `npm ci`, from the `package.json` beside the action. Dependabot follows the version there, and `make generate-allure` uses the same one on your computer.
2. **Restore history**: clones the `allure-history` branch and copies its `history.jsonl` back to the repo root. If the branch doesn't exist (first run), `|| echo "⚠️ First run"` stays silent.
3. **Generate report**: `allure generate` (output dir, `historyPath` and categories all come from `allurerc.mjs` — no more `-o`/`--clean` flags; `--clean` was removed in Allure 3).
4. **Save history**: pushes the new `history.jsonl` onto the `allure-history` branch.

## One environment per machine

The CI runs every test on two systems and two versions of Python. Without a label, Allure takes these four results for **retries of a single test**, and shows only one.

- `tests/conftest.py` labels every result with its system (`os`) and its Python (`python`).
- `allurerc.mjs` reads these labels and makes one environment per pair, "Linux · Python 3.14" for example. A new Python in the matrix needs no change.
- The action ends with a check: a result without an environment fails the job.

The report then has a menu to choose the environment, and a chart of the problems by environment.

## `allure-history-push`

```yaml
allure-history:
  ...
  concurrency:
    group: allure-history-push
    cancel-in-progress: false
```

Prevents **two concurrent runs** from pushing to `allure-history` simultaneously.  
The second waits. `cancel-in-progress: false` → we _don't_ cancel a running job, we wait.

## Putting it online

GitHub replaces the whole site each time it is published. So the report is published with the books, by `pages.yml` (see [`../10-cicd/06-ocarina-melody-workflow.md`](../10-cicd/06-ocarina-melody-workflow.md)):

```yaml
pages:
  name: Site
  needs: allure-history
  if: ${{ !cancelled() && needs.allure-history.result == 'success' && github.ref == 'refs/heads/main' }}
  uses: ./.github/workflows/pages.yml
```

- The report is published **even if tests failed**. That is precisely the day you want to read it.
- It is published only from `main`. Elsewhere, on a pull request for example, the tests run and upload nothing: nobody would read it.

The report stays available for 90 days on GitHub, so `pages.yml` can put a corrected book online without running the tests again.

## `allurerc.mjs`

The configuration lives in one file, `allurerc.mjs`, which the Allure CLI loads:

```javascript
// allurerc.mjs — Allure 3 configuration.
export default {
  name: "Ocarina",
  output: "allure-report",
  historyPath: "./history.jsonl",
  historyLimit: 20,
  environments, // read from the labels of the results
  // … the variables of the run, the charts and the reading of the results …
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

A plain object is exported on purpose, rather than `defineConfig` from the `allure` package: that import isn't guaranteed to resolve from the root of the repository.

```makefile
.PHONY: test
test: cram-test
	$(RUN) pytest --alluredir=$(ALLURE_RESULTS) -vv --hypothesis-show-statistics -n auto --maxprocesses 4 --dist loadfile
```

The `make test` target no longer copies `categories.json` into the results — the categories ship in `allurerc.mjs`. Allure uses them to bucket failures into matching categories in the HTML report.

## Statuses

| Status    | Meaning                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------ |
| `passed`  | The test passed.                                                                                 |
| `failed`  | The test failed (assertion / invariant). Category: "Invariant violations" or "Assertion errors". |
| `broken`  | The test crashed before it could check anything. Category: "Test defects".                       |
| `skipped` | The test didn't run. Category: "Skipped".                                                        |

## Navigation

```
https://mojo-molotov.github.io/ocarina/allure-report/

  ├─ Results             (all the tests, sorted by file)
  ├─ Categories          (Test defects, Invariant violations, Assertion errors, Skipped)
  ├─ Quality Gates       (empty: no threshold is set)
  ├─ Global Attachments  (empty)
  └─ Global Errors       (empty)
```

In "_Results_", filters keep the tests of a tag, the flaky ones, or those whose result has just changed. That last filter needs the history: without it, Allure has nothing to compare.

Beware of the "_Retried_" counter: each test runs on two systems and two versions of Python, and Allure counts these extra runs as retries.
