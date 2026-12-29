# Quality checks (run before every commit)

```bash
ruff format src/          # format
ruff check src/           # lint (project's chosen ruleset; ALL is the strict default)
mypy src/                 # type check
pre-commit run --all-files --config .pre-commit-config.yaml
```

**A green `mypy` has one blind spot**: a chain written directly in a `return` may mix two pages in one `drive_page` unnoticed. Name the chain first
(see `CLAUDE.md` → "Name the chain, then return it").

All four should be clean before committing. The CI gate should run the same checks — if `ruff` or `mypy` complain locally and CI doesn't, or vice
versa, the local environment has drifted (different tool version, missing dependency, stale venv); investigate before pushing.

`pre-commit run --all-files` is the catch-all — it runs every hook against the full tree, not just staged files. Useful after a bulk rename or
refactor where the staged-file view is misleading.
