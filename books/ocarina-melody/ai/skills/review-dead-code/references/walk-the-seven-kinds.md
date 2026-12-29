# Walk the seven kinds

For each kind:

- Run the detection grep (or `vulture` for the catch-all kind).
- Filter false positives: names referenced via `__all__`, dynamic `getattr`, string-based plugin registries, anything imported in a `TYPE_CHECKING`
  block but used at runtime in a stub, anything called from `main.py` indirectly.
- Capture each true positive as `(file:line, kind, symbol, dependency tree)`.

The dependency tree for a symbol is the set of project-internal names it transitively imports / calls — anything that, if the symbol moves to
`incubator/`, must move with it to keep the moved file standalone. External dependencies (stdlib, `selenium` / `playwright`, `ocarina`, `requests`) do
**not** belong in the tree — they remain importable from `incubator/` exactly as they were from `src/`.

Build the tree by walking imports (AST or `grep` on `from src.* import` / `import src.*`) one hop at a time, recording each project-internal name the
symbol pulls in, then recursing into each of those names' own dependencies. Stop at:

- Names that are referenced elsewhere in `src/` _outside the dead set_ — those are shared, they don't move.
- External imports (above).
- The symbol itself (don't recurse infinitely on self-reference).

A symbol whose tree contains a shared name needs special handling: the shared name **stays in `src/`**, and the moved file imports it back from
`src.<canonical-path>` (re-pointed if the canonical path itself moves later). Surface this in the per-finding report so the user understands the shape
of the move.
