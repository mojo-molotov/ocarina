# Source-root resolution

The skill targets the project's source root. Resolution order:

1. **Explicit user argument** — if the user names a directory, use it.
2. **Project config** — read `pyproject.toml` (`[tool.ruff] src = [...]`, `[tool.setuptools] packages.find.where = [...]`, `[tool.hatch.build]`,
   `[tool.poetry]`, `[tool.mypy] files = ...`), `setup.cfg`, `setup.py`, `package.json` for non-Python tooling. First match wins.
3. **Default** — `src/`.

`<source-root>/incubator/` is the move target. Create it on first incubation; gitignore nothing (the incubator is committed — its visibility is the
point). If the project already has an `incubator/` elsewhere, surface the discrepancy and ask before creating a second one.
