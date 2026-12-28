# Install the Ocarina skill battery into Claude Code

The ~40 workflow skills ship with **the Holy Book** (`mojo-molotov/ocarina-holy-book`), under its `ai/skills/` directory (catalogued in
`ai/skills/README.md` there). They are **not** vendored into the test suite — a suite checkout has no `ai/skills/` of its own. So the source is a
local clone of the Holy Book: use the path recorded in `CLAUDE.local.md` (Step 6 lists it among the repo clones), or clone it now if it is missing:

```bash
git clone https://github.com/mojo-molotov/ocarina-holy-book.git <path>
```

Claude Code only discovers skills from its own skills directories — it does not read the Holy Book's `ai/skills/` directly. Copy the battery from the
clone into one of those directories so the workflows are invokable.

**Ask the user which scope they want** — don't assume:

- **Personal** (`~/.claude/skills/`) — the skills are available in every project on this machine. Right for a contributor who wants the Ocarina
  workflows everywhere.
- **Project** (`.claude/skills/`) — scoped to this repo only. Right when the skills should not leak into the contributor's other projects.

Copy every skill directory (`ai/skills/*/` matches only directories, so `README.md` is excluded; the `SKILL.md` check is the belt-and-suspenders):

```bash
HOLY_BOOK="<path to the ocarina-holy-book clone>"   # the path recorded in CLAUDE.local.md

# Pick ONE destination:
DEST="$HOME/.claude/skills"        # personal — all projects on this machine
# DEST=".claude/skills"            # project — this repo only

mkdir -p "$DEST"
for skill in "$HOLY_BOOK"/ai/skills/*/; do
  [ -f "${skill}SKILL.md" ] || continue   # only directories that hold a SKILL.md
  cp -R "${skill%/}" "$DEST/"             # no trailing slash: macOS would copy the contents, not the directory
done
```

If you chose the **project** scope, add `.claude/skills/` to `.gitignore` — the copy is a per-machine artifact and `ai/skills/` stays the single
tracked source of truth. Committing the copy would duplicate the battery inside its own repo.

This is a **copy**, not a symlink: it snapshots the Holy Book's `ai/skills/` as it is now. When that directory changes (a `git pull` in the Holy Book
clone adds, removes, or edits skills), re-run this step to refresh the copy — see "When to re-run this skill". A copy survives the clone being moved
or deleted; the cost is that a renamed or removed skill leaves a stale directory at `$DEST` to delete by hand.
