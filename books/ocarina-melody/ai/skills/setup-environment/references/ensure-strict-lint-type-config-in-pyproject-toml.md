# Ensure strict lint + type config in `pyproject.toml`

**Ruff — `pyproject.toml`:**

```toml
[tool.ruff.lint]
select = ["ALL"]
ignore = [
    # "B008",  # NEVER ignore without understanding function-call-in-default-argument
    "ANN002",  # *args annotation
    "ANN003",  # **kwargs annotation
    "ANN201",  # public-function return type
    "ANN202",  # private-function return type (ocarina-with-ai-example only)
    "TRY003",  # long messages in raise
    "C901",    # function too complex
    "D203",    # conflicts with D211
    "D213",    # conflicts with D212
    "COM812",  # conflicts with the ruff formatter
]

[tool.ruff.lint.per-file-ignores]
# A chain is named, then returned: see below.
"src/tests/scenarios/**" = ["RET504"]

[tool.ruff]
exclude = ["**/.venv/**", "**/bin/**", "**/__init__.py", "**/__bypass_linter__"]
```

**`RET504` is off in the scenarios, and must stay off.** It asks to replace `chain = (...)` then `return chain` with `return (...)`, where mypy stops
seeing two different pages in one `drive_page`. Its automatic fix brings the blind spot back.

`select = ["ALL"]` is the load-bearing baseline. The `ignore` list is **project-owned and deliberate** — the `D203`/`D213`/`COM812` entries resolve
real conflicts with the formatter / each other, and the `ANN`/`TRY003`/`C901` entries are the project's chosen relaxations. Don't strip them to "make
it stricter"; they're there on purpose. (`ocarina-with-ai-example` adds `ANN202` to the list — the lists are close but not byte-identical across
projects.) In ruff ≥ 0.2 `select` lives under `[tool.ruff.lint]`; read the existing table before adding a second one — a duplicated `[tool.ruff.lint]`
is a config error.

**mypy — `mypy.ini`** (separate file, not `pyproject.toml`):

```ini
[mypy]
mypy_path = src
python_version = 3.14
strict = true

# * ... Allow missing annotations (type inference is cool)
disallow_incomplete_defs = false

# * ... Allow missing annotations (type inference is cool)
disallow_untyped_defs = false
```

`strict = true` turns on the full strict bundle, then the two `disallow_*_defs = false` lines deliberately walk back the untyped-def checks so type
inference can cover unannotated defs — that pairing **is** the example baseline, not an oversight. Match `python_version` to what the project's
`pyproject.toml` declares (the examples pin `3.14`). `mypy_path = src` is what lets `mypy src/` resolve intra-suite imports without the `src.` prefix.

Resolve in this order:

- **Present and matches the examples** → leave it; the project already owns this decision.
- **Missing** → create `mypy.ini` and the `pyproject.toml` ruff tables above.
- **Present but weaker** (a partial `select`, `strict` absent/`false`, or per-rule `ignore` / `# noqa` blanket that guts the ruleset beyond the
  example list) → surface the diff and **ask the user before tightening**. Reaching the example baseline is the goal, but silently overwriting a
  project's deliberate relaxation is the one move to avoid — show what you'd change and let the user confirm.

After writing, confirm the tools read it: `ruff check src/` should report the broad ruleset and `mypy src/` the strict checks. The only
`pyproject.toml` edit this skill makes is the ruff tables — it does not touch the dependency lists, build config, or versions.
