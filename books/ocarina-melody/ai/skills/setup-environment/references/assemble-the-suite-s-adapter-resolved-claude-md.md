# Assemble the suite's adapter-resolved `CLAUDE.md`

**A third appendix, if `profile-environment` has run.** The Holy Book core is authored at **maximum latitude** (CURA is an open public demo — read the
source, probe the live app, research on the web). When the engagement is narrower — a client site, an internal app, an NDA, live PII — the
`profile-environment` skill emits a suite-root **`CLAUDE.profile.md`** that _tightens_ those defaults. It is **not** shipped by the Holy Book; it's
generated locally per engagement. If it exists, concatenate it as the final appendix so the engagement envelope rides in the same auto-loaded file.
Run `profile-environment` first if this SUT isn't the open public-demo case and no profile exists yet.

**Default: the slim text.** `ai/CLAUDE.slim.md` with an appendix is under 32 KB, the size where some agents cut the file. The full `ai/CLAUDE.md` with
an appendix is about 71 KB, loaded on every turn. The full text is copied to `.ocarina-context/CLAUDE.full.md`, and the slim one says when to open it.
Use `--full` only if the user asks for it.

Run the script of this skill from the suite's root. The Holy Book clone is the path recorded in `CLAUDE.local.md`:

```bash
python "$HOLY_BOOK/ai/skills/setup-environment/scripts/assemble_context.py" --holy-book "$HOLY_BOOK" --adapter selenium   # or playwright
```

- **The agent reads `AGENTS.md`?** Add `--output AGENTS.md`.
- **The profile goes last**, so that its tightening rules are the final word. The other adapter's appendix is left out.
- **The project's own rules** go below the `ocarina:end` marker, or in `CLAUDE.local.md`. Each run replaces only the generated part.
- **Exit code 2**: the suite already has a context file that the script did not write. Show it to the user and ask. `--adopt` keeps all of its text
  under the generated part; if that text is an older copy of these rules, propose to remove it. Leaving the file alone is also a valid answer. Never
  delete it to make the script pass.
- **A size warning**: over 32 KB. Tell the user; shorten the project's own rules, never the profile.

Run this step again when the adapter changes, when the Holy Book clone is updated, or when `profile-environment` rewrites the profile.
