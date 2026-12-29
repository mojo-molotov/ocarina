# Apply each chosen motion

#### Incubate

1. Create `<source-root>/incubator/` if it doesn't exist. Mirror the path structure under it (`src/connectors/foo.py` →
   `src/incubator/connectors/foo.py`).
2. Move the symbol's source code into the new file. If the dead symbol shares its original file with live symbols, **excise** it rather than moving
   the whole file: take only the dead symbol's definition (plus its own helpers from Step 2 that travel with it). The other contents of the original
   file stay where they are.
3. For each project-internal dependency the symbol pulled in:
   - If the dependency is shared with live code (Step 2 marked it as such), the moved file imports it back from its original canonical path
     (`from src.constants.urls import LOGIN_URL`).
   - If the dependency is itself dead and travels with the move, place it in the matching incubator location and re-point the moved file's import to
     the new path (`from src.incubator.connectors.helpers import _build_dispatcher`).
4. In the original file (the one the dead symbol was excised from), remove any imports that are now unused. Run `ruff check --select F401 --fix` if
   Ruff is the configured linter; otherwise apply the equivalent for the project's tool.
5. Run the project's full quality loop (Step 1 resolution). If anything fails, **stop**: report the failure to the user and ask whether to back out
   the move or fix forward. Do not paper over a failure with `# type: ignore` or `# noqa` — those are forbidden as fix-by-suppression per
   `review-type-ignore`.
6. Run the project's formatter (`ruff format <source-root>` by default).
7. Confirm to the user: paths moved, paths edited, quality loop result.

#### Delete

1. Show a final diff-shaped preview: the file edits the delete will produce (including any project-internal dependencies that become orphaned and
   would also be deleted in the same pass). Ask for explicit confirmation.
2. Remove the symbol's definition. Remove any project-internal dependency that is now unreferenced anywhere (recurse: a freshly-orphaned helper that
   itself referenced other now-orphan helpers, delete them too).
3. Clean up orphaned imports in any file the deletion touched (same `--select F401 --fix` motion, or the project equivalent).
4. Run the project's quality loop. If it fails, **stop** and ask. Do not suppress.
5. Run the project's formatter.
6. Confirm to the user: paths edited / removed, quality loop result.

#### Keep

Record the decision in the audit's session log (kept in-conversation; this skill writes no durable artifacts unless the user asks). Move to the next
finding.
