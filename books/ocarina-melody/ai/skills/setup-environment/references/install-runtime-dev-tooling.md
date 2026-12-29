# Install runtime + dev tooling

```bash
pip install . ruff mypy mypy-extensions typing-extensions pre-commit
```

`pip install .` reads `pyproject.toml` and pulls Ocarina + suite dependencies. The dev tools (`ruff`, `mypy`, `pre-commit`) are usually not in the
runtime dependency set — install them explicitly.

If the project pins additional dev tooling in an optional-dependencies group (`pip install .[dev]`), use that form instead.

**On Windows**, set `PYTHONUTF8=1` and `PYTHONIOENCODING=utf-8` for the runs: the logs are in UTF-8.

**Secrets**: on any SUT that is not a public demo, create a gitignored `.env` with placeholders, and let the user fill it. Never ask for a secret in
the chat. The suite reads it through `EnvGetters` (see `CLAUDE.md` → "Conventions").
