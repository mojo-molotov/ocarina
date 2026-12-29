# Install the Ocarina skill battery

The workflow skills ship with **the Melody** (`books/ocarina-melody` in the `mojo-molotov/ocarina` repository), under its `ai/skills/` directory
(catalogued in `ai/skills/README.md` there). They are **not** vendored into the test suite — a suite checkout has no `ai/skills/` of its own. So the
source is a local clone of the Melody: use the path recorded in `CLAUDE.local.md` (Step 6 lists it among the repo clones), or clone it now if it is
missing:

```bash
git clone https://github.com/mojo-molotov/ocarina.git <path>
```

No agent reads the Melody's `ai/skills/` directly. Copy the battery from the clone into a folder that yours reads.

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

From the suite's root, run the script of the clone. Try it with `--dry-run` first:

```bash
MELODY="<path to the ocarina clone>/books/ocarina-melody"   # the path recorded in CLAUDE.local.md

# --agent claude: Claude Code. --agent agents: Codex, Cursor, Copilot, OpenCode.
# --scope project: this project only. --scope user: every project of this machine.
python "$MELODY/ai/skills/setup-environment/scripts/install_skills.py" --agent claude --scope project
```

For another folder, or for only some of the families, copy by hand or give `--dest <folder>`.

- **It is a copy**, which survives the clone being moved or deleted. After a `git pull` in the clone, run it again: it updates the skills that changed
  and removes those that the Melody no longer has.
- **It never touches a skill it did not write**, nor a copy that was changed by hand. It names them, changes nothing and exits with 2. Show that list
  to the user: a copy made by the older `cp -R` step is refused too, once it differs. Move those folders away only when they agree.

If you chose **this project only**, add that folder to `.gitignore`: the copy belongs to one machine, and `ai/skills/` stays the single tracked
source.
