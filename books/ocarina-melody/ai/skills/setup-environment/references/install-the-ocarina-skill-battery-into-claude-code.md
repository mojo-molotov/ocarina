# Install the Ocarina skill battery

The workflow skills ship with **the Holy Book** (`mojo-molotov/ocarina-holy-book`), under its `ai/skills/` directory (catalogued in
`ai/skills/README.md` there). They are **not** vendored into the test suite — a suite checkout has no `ai/skills/` of its own. So the source is a
local clone of the Holy Book: use the path recorded in `CLAUDE.local.md` (Step 6 lists it among the repo clones), or clone it now if it is missing:

```bash
git clone https://github.com/mojo-molotov/ocarina-holy-book.git <path>
```

No agent reads the Holy Book's `ai/skills/` directly. Copy the battery from the clone into a folder that yours reads.

| Agent                                   | This project only | Every project of this machine |
| --------------------------------------- | ----------------- | ----------------------------- |
| Claude Code                             | `.claude/skills/` | `~/.claude/skills/`           |
| Codex, Cursor, GitHub Copilot, OpenCode | `.agents/skills/` | `~/.agents/skills/`           |

Read on 29 December 2026 in the documentation of each one. Only Claude Code was tried. Another agent: look for its skills folder in its documentation.
Several agents on the same suite: Copilot and OpenCode also read `.claude/skills/`; for the others, copy twice.

**Ask the user which agent, and which of the two scopes.** Every project: for a contributor who wants these workflows everywhere. This project only:
when they must not appear in the other projects.

**Codex lists the skills by name only**, unless `omit_skill_descriptions = false` is set under `[features]` in `~/.codex/config.toml`. Set it: the
descriptions say when to use each skill. The list then has a limited space, 2% of the context window, and the whole battery takes about 19,000
characters. Copy only the families you need, or raise `skills.max_context_tokens`.

Copy every skill directory (`ai/skills/*/` matches only directories, so `README.md` is excluded; the `SKILL.md` check is the belt-and-suspenders):

```bash
HOLY_BOOK="<path to the ocarina-holy-book clone>"   # the path recorded in CLAUDE.local.md

# Pick ONE destination:
DEST="$HOME/.claude/skills"        # Claude Code, every project of this machine
# DEST=".claude/skills"            # Claude Code, this project only
# DEST="$HOME/.agents/skills"      # Codex, Cursor, Copilot, OpenCode: every project
# DEST=".agents/skills"            # the same, this project only

mkdir -p "$DEST"
for skill in "$HOLY_BOOK"/ai/skills/*/; do
  [ -f "${skill}SKILL.md" ] || continue   # only directories that hold a SKILL.md
  cp -R "${skill%/}" "$DEST/"             # no trailing slash: macOS would copy the contents, not the directory
done
```

If you chose **this project only**, add that folder to `.gitignore` — the copy is a per-machine artifact and `ai/skills/` stays the single tracked
source of truth. Committing the copy would duplicate the battery inside its own repo.

This is a **copy**, not a symlink: it snapshots the Holy Book's `ai/skills/` as it is now. When that directory changes (a `git pull` in the Holy Book
clone adds, removes, or edits skills), re-run this step to refresh the copy — see "When to re-run this skill". A copy survives the clone being moved
or deleted; the cost is that a renamed or removed skill leaves a stale directory at `$DEST` to delete by hand.
