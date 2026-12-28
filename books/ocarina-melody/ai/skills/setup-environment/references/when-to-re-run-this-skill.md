# When to re-run this skill

- First clone on a new machine.
- Python minor-version bump (`.venv` is version-locked; rebuild it).
- A dependency change in `pyproject.toml` that `pip install .` would resolve differently.
- A `.pre-commit-config.yaml` change introducing new hook IDs or mirror revs.
- The strict `ruff` config (`pyproject.toml`) or `mypy.ini` drifted, was reset, or a new project lacks it (re-run Step 8 alone to re-ground the
  baseline).
- After a driver upgrade (new Chrome major → new chromedriver → new path in `CLAUDE.local.md`).
- After the Holy Book's `ai/skills/` gains, loses, or edits a skill (a `git pull` in the Holy Book clone, an upstream skill update) — the Claude Code
  copy from Step 4 is a snapshot and must be refreshed (re-run Step 4 alone; the rest of the setup is unaffected).
- After the Holy Book's `ai/CLAUDE*.md` changes (a `git pull` adds or edits a rule, in the core or an appendix) — the suite's generated `CLAUDE.md` is
  a snapshot and must be re-assembled (re-run Step 7 alone).
- After `profile-environment` writes or updates `CLAUDE.profile.md` (a new engagement, or the engagement's terms changed — staging → prod, demo data
  became real, an NDA landed) — the suite's generated `CLAUDE.md` must be re-assembled to fold the new envelope in (re-run Step 7 alone).
- **When switching driver adapter** (Selenium ↔ Playwright ↔ a local build). The adapter line in `CLAUDE.local.md`, the **generated `CLAUDE.md`**
  (re-run Step 7 — a different appendix gets concatenated), the CLI flags in the smoke check, and any optional-dependency install all need to follow.
