---
name: setup-environment
description:
  "Set up or refresh a suite's local environment: venv, driver adapter, ruff/mypy/pre-commit, skills and the assembled `CLAUDE.md`. Use on first
  checkout, after a dependency, Python or Holy Book update, when switching adapter, or when the strict config has drifted. Skip for what the AI may do
  (`profile-environment`)."
---

# Setup environment — local venv, tooling, driver paths, quality checks

A short, repeatable procedure to make a freshly-cloned Ocarina suite runnable, lintable, and type-clean on this machine. The steps below are the
canonical shape; defer to the project's `pyproject.toml` / `.pre-commit-config.yaml` if it pins different versions or extra dependencies.

## Step 1 — Python venv

```bash
python -m venv .venv
source .venv/bin/activate
```

Python version: match what `pyproject.toml` declares (or CI uses). If `python` resolves to an older version, use `python3.X -m venv .venv` with the
right minor.

## Step 2 — Install runtime + dev tooling

Read `references/install-runtime-dev-tooling.md` before this step: it has the details.

## Step 3 — Pre-commit hooks (config + install)

Two parts: the repo-tracked `.pre-commit-config.yaml` (the hook set), then `pre-commit install` (the local `.git/hooks/pre-commit` shim). Verify the
config matches `ocarina-with-ai-example`; create it if missing. If one exists but differs (extra hooks, a different rev, a `local` mypy hook wired
differently), surface the diff and **ask before changing it** — same rule as Step 8's config.

Read `references/pre-commit-hooks.md` before this step: it has the details.

## Step 4 — Install the Ocarina skill battery

Ask which agent and which scope (this project, or every project of the machine), then run `scripts/install_skills.py`. It never overwrites a skill
that it did not write.

Read `references/install-the-ocarina-skill-battery-into-claude-code.md` before this step: it has the details.

## Step 5 — Pick the driver adapter

Ocarina is adapter-shaped: the framework's hard couplings are the test hierarchy (`Test → TestSuite → TestCampaign → TestCycle`), the scenario DSL
(`drive_page` / `act`), and the typed plumbing around them — _how_ it drives the browser is delegated to an adapter. **Ocarina ships two adapters:
Selenium and Playwright** (Playwright since v1.1.3). Neither is a silent default — the adapter is an authoring decision, so **ask**. The suite may
already be wired for one (grep for `create_selenium_test` vs `create_playwright_test`, `WebDriverWait` vs `driver.submit`); confirm rather than
assume.

Read `references/pick-the-driver-adapter.md` before this step: it has the details.

## Step 6 — Per-machine config (`CLAUDE.local.md`)

Read `references/per-machine-config.md` before this step: it has the details.

## Step 7 — Assemble the suite's adapter-resolved `CLAUDE.md`

The Holy Book ships a slim context (`ai/CLAUDE.slim.md`, the default), a full one (`ai/CLAUDE.md`, read on demand) and one appendix per adapter.
`scripts/assemble_context.py` joins the slim one, the appendix chosen in Step 5 and `CLAUDE.profile.md` if it exists. It never overwrites a file that
it did not write.

Read `references/assemble-the-suite-s-adapter-resolved-claude-md.md` before this step: it has the details.

## Step 8 — Ensure strict lint + type config in `pyproject.toml`

The quality loop (next step) is only as strict as the config it reads. On a fresh project `ruff` and `mypy` fall back to their lenient defaults —
`ruff` runs a small default ruleset, `mypy` checks almost nothing. Verify the strict baseline matches the worked examples (`ocarina-example` /
`ocarina-with-ai-example`); create it if missing. **Ruff lives in `pyproject.toml`; mypy lives in a separate `mypy.ini`** — that split is the example
shape, don't collapse mypy into `[tool.mypy]`.

Read `references/ensure-strict-lint-type-config-in-pyproject-toml.md` before this step: it has the details.

## Step 9 — Quality checks (run before every commit)

Read `references/quality-checks.md` before this step: it has the details.

## Step 10 — Smoke-check the runner

A 30-second confidence check that the venv is wired correctly and the adapter resolves. Run a single test (or the smoke campaign) before declaring
setup done. Flags depend on the adapter chosen in Step 5 — Selenium needs `--driver-path` + `--browser chrome|firefox|edge|safari`; Playwright takes
`--browser chromium|firefox|webkit` (no driver path) plus optional `--video-dir` / `--trace-dir`; an HTTP adapter takes neither. Read the chosen
adapter's `<Name>CliStoreSingleton` for the exact keys.

Read `references/smoke-check-the-runner.md` before this step: it has the details.

## When a command stays blocked — hand off to the user's shell

A browser that won't launch, `spawn UNKNOWN`, `Permission denied`, a missing system library, a venv / `PATH` mismatch, a proxy or TLS error: if one
first check does not solve it, don't guess and don't loop.

Read `references/blocked-command.md` when it happens; the commands for each shell are in `references/user-shell-hand-off.md`.

## When to re-run this skill

See `references/when-to-re-run-this-skill.md`.

## What this skill does NOT do

- The config it touches is the strict lint/type baseline: the `ruff` tables in `pyproject.toml` (Step 8), the `mypy.ini` file (Step 8), and the
  `.pre-commit-config.yaml` hook set (Step 3) — and even there it asks before tightening a config the project deliberately relaxed. It does not touch
  `pyproject.toml`'s dependency lists, build config, or versions.
- It does not change CI workflow files. The CI gate is the canonical reference; local setup mirrors it, never the other way round.
- It does not install browsers or download drivers. Driver acquisition is out of scope (use the browser vendor's distribution channel); this skill
  only wires the path once the binary exists.
- It does not guess driver paths or credentials. `CLAUDE.local.md` is gitignored precisely because per-machine values must be supplied, not inferred.
- It does not pick the adapter for the user. The choice is surfaced (Step 5) and recorded (Step 6); the decision stays with the user, the same as a
  dataset choice (see `CLAUDE.md` → "Datasets are authoring decisions").
- It does not profile the engagement envelope (source/probing/data/egress/security/autonomy/change-surface latitude). That's `profile-environment`,
  which emits `CLAUDE.profile.md`; Step 7 only concatenates that appendix if it exists. Setup assumes the open public-demo default until profiling
  narrows it.
- It does not pick the skill-install scope for the user. Step 4 surfaces personal vs project; the decision stays with the user.
- It does not symlink the skill battery or version it. Step 4 copies — the Claude Code copy drifts from `ai/skills/` until re-run. This is deliberate
  (a copy survives the repo being moved or deleted); the cost is the manual refresh noted above.
- It does not edit the Holy Book's `ai/skills/` or `ai/CLAUDE*.md`. Those are the Holy Book's tracked source of truth; this skill only
  copies/assembles them outward — the skill battery into the agent's reach (Step 4), the adapter-resolved `CLAUDE.md` into the suite root (Step 7).
- It does not hand-edit the suite's generated `CLAUDE.md`, nor silently overwrite a `CLAUDE.md` that carries project-specific rules. Step 7 generates
  by concatenation (core + chosen appendix) and asks before clobbering a non-generated file; project-specific rules live in a fenced section or
  `CLAUDE.local.md`, never as hand edits to the generated body.
- It does not fork Ocarina. A locally-built adapter lives in `src/lib/ext/ocarina/adapters/<name>/` inside the suite — upstreaming it (if ever) is a
  separate motion, not a setup step.
