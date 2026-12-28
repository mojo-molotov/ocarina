# Assemble the suite's adapter-resolved `CLAUDE.md`

**A third appendix, if `profile-environment` has run.** The Holy Book core is authored at **maximum latitude** (CURA is an open public demo — read the
source, probe the live app, research on the web). When the engagement is narrower — a client site, an internal app, an NDA, live PII — the
`profile-environment` skill emits a suite-root **`CLAUDE.profile.md`** that _tightens_ those defaults. It is **not** shipped by the Holy Book; it's
generated locally per engagement. If it exists, concatenate it as the final appendix so the engagement envelope rides in the same auto-loaded file.
Run `profile-environment` first if this SUT isn't the open public-demo case and no profile exists yet.

It is a **generated artifact, not a hand-edited file.** Regenerate it (re-run this step) whenever the adapter switches or the Holy Book clone updates,
exactly like the skill-battery copy in Step 4 — same copy-not-symlink rationale. Don't hand-edit the generated file; project-specific rules go in a
clearly-marked separate section (see the overwrite note) or in `CLAUDE.local.md`.

Source = the Holy Book clone (path recorded in `CLAUDE.local.md`). Concatenate the core + the chosen appendix into the suite-root `CLAUDE.md`:

```bash
HOLY_BOOK="<path to the ocarina-holy-book clone>"   # the path recorded in CLAUDE.local.md
ADAPTER="selenium"   # or "playwright" — the choice from Step 5

{
  cat "$HOLY_BOOK/ai/CLAUDE.md"
  printf '\n\n---\n\n'
  cat "$HOLY_BOOK/ai/CLAUDE.$ADAPTER.md"
  # Engagement envelope, if profile-environment has produced one (suite-local, not from the Holy Book):
  [ -f ./CLAUDE.profile.md ] && { printf '\n\n---\n\n'; cat ./CLAUDE.profile.md; }
} > ./CLAUDE.md.tmp && mv ./CLAUDE.md.tmp ./CLAUDE.md
```

The profile appendix goes **last** so its tightening rules read as the final word over the core's max-latitude defaults. (The write goes through a
temp file because `./CLAUDE.profile.md` is read in the same pipeline that produces `./CLAUDE.md` — though they're different files today, the temp-file
form is the safe habit if the profile is ever inlined.)

The **other** adapter's appendix is deliberately omitted — the suite is wired on one adapter, and the core's "→ see the adapter appendix" pointers now
resolve to the appended section in the same file. The slim variant needs no merge (it already inlines the adapter-neutral principle with per-adapter
bullets); copy it verbatim if the suite uses it: `cp "$HOLY_BOOK/ai/CLAUDE.slim.md" ./CLAUDE.slim.md`.

**Ask before overwriting.** If the suite already has a `CLAUDE.md` that isn't a clean prior generation — it carries project-specific rules, a
different SUT's facts, or hand edits — don't clobber it. Surface the diff and offer: (a) regenerate the core+appendix and re-apply the
project-specific section on top (keep that section clearly fenced so the next regen preserves it), (b) keep the suite's `CLAUDE.md` and only
append/refresh the adapter appendix section, or (c) leave it untouched. A freshly-cloned suite with **no** `CLAUDE.md`, or one whose `CLAUDE.md` is a
verbatim prior concat, regenerates without asking. Same rule as the strict-config step below: reaching the Holy Book baseline is the goal, silently
overwriting a deliberate local divergence is the one move to avoid.
