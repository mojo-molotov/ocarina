# Tooling resolution

The quality loop the skill runs after each applied motion is the project's loop, not a hardcoded one. Resolution order:

| Tool kind    | Default                                    | Detected via                                                                                                                                 |
| ------------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Linter       | `ruff check`                               | `pyproject.toml` `[tool.ruff]`, `.ruff.toml` → Ruff. `pyproject.toml` `[tool.flake8]` / `.flake8` → flake8. `setup.cfg` `[pylint]` → pylint. |
| Formatter    | `ruff format`                              | `pyproject.toml` `[tool.ruff.format]` → Ruff. `pyproject.toml` `[tool.black]` / `black` in dev deps → Black. `[tool.isort]` → isort follows. |
| Type checker | `mypy`                                     | `pyproject.toml` `[tool.mypy]` / `mypy.ini` → mypy. `[tool.pyright]` / `pyrightconfig.json` → pyright. `[tool.pyre]` → Pyre.                 |
| Pre-commit   | `pre-commit run --all-files` if configured | `.pre-commit-config.yaml` present.                                                                                                           |

If the project uses something else (`pylint`, `Pyright`, `Black`, `isort`, …), use it. The skill's contract is _"the code that comes out passes the
project's quality loop"_, not _"the code passes Ruff and mypy"_.

If no quality loop is configured at all, surface that as a finding before applying any motion and ask whether to proceed without verification.
