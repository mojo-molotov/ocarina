# Ask, per finding, for the motion

For each finding the audit surfaced (in the order shown), prompt the user with the three options:

- **delete** — remove the symbol and any project-internal dependencies that become unreferenced after its removal. Requires a second confirmation
  before the file edits.
- **incubate** — move the symbol plus its full project-internal dependency tree into `<source-root>/incubator/`, mirroring the original module layout
  (e.g. `src/connectors/foo.py` → `src/incubator/connectors/foo.py`). Show the dependency tree from Step 2 alongside the prompt so the user sees what
  travels with the move.
- **keep** — record the decision (no edit). Useful for symbols that vulture / grep flagged but the user knows are about to be wired in by an in-flight
  branch.

Batch the prompts if the user prefers ("delete all dead constants; incubate everything else; let me eyeball POMs one by one"). Default is per-finding.
