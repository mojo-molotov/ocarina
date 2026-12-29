# Pre-commit hooks (config + install)

This is the config — it runs the same three tools as the quality loop (Step 9), so a commit is gated on exactly what CI checks:

```yaml
repos:
  - repo: https://github.com/astral-sh/ruff-pre-commit
    rev: v0.15.12 # author's choice — see note below
    hooks:
      - id: ruff-format
        files: ^src/
      - id: ruff-check
        files: ^src/
        args: [--fix]

  - repo: local
    hooks:
      - id: mypy
        name: mypy
        entry: mypy src/
        language: system
        types: [python]
        pass_filenames: false
        files: ^src/
```

Notes:

- **`rev` is the author's call** — pin to a fixed version, track latest, or match the installed ruff; don't impose `v0.15.12` (that's just what
  `ocarina-with-ai-example` happens to pin). Just be aware: if `rev` and the installed ruff diverge, the hook and the local `ruff check src/` can
  disagree (the drift Step 9 warns about). If you create the file fresh, a sensible default is the installed `ruff version`, but leave an existing
  `rev` alone unless the author wants it bumped.
- **mypy is a `local` / `language: system` hook** — it runs the venv's `mypy`, the same binary as Step 9, so the `mypy.ini` from Step 8 is honoured.
  `pass_filenames: false` + `entry: mypy src/` means it always checks the whole `src/` tree, not just staged files (mypy needs the full module graph).

Then wire the local shim:

```bash
pre-commit install --config .pre-commit-config.yaml
```

`pre-commit install` only wires `.git/hooks/pre-commit`; it does not validate the config content. Re-run it whenever the hook config changes
substantively (new hook IDs, new mirror revs).

## Keep the agent from skipping them

An agent in a hurry can write `git commit --no-verify`. `agent_guard.py`, in the `profile-environment` skill, refuses it before it runs, with
`--block verify`. Its `references/guardrail-hooks.md` has the configuration, the limits and the other groups. Show it to the user, who installs it.
