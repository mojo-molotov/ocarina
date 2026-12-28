# Install runtime + dev tooling

```bash
pip install . ruff mypy mypy-extensions typing-extensions pre-commit
```

`pip install .` reads `pyproject.toml` and pulls Ocarina + suite dependencies. The dev tools (`ruff`, `mypy`, `pre-commit`) are usually not in the
runtime dependency set — install them explicitly.

If the project pins additional dev tooling in an optional-dependencies group (`pip install .[dev]`), use that form instead.
