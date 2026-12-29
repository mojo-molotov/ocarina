# Maintaining the skills

## The gardener

`pnpm garden` checks the skills in `ai/skills/`, the `ai/CLAUDE*.md` files and the pages that list the skills. It is a plain script: no model, no
network. Each finding comes with a `Fix:` line.

- **Errors** stop the CI (`pnpm garden --strict`): a skill over 8 KB, a dead skill name, a reference file missing or never mentioned, a count that is
  no longer true, a bad header.
- So is a default context, `ai/CLAUDE.slim.md` with either appendix, over 32 KB.

`SKILL.md` keeps the purpose, the steps and the hard rules. Checklists, report templates and examples go into `references/`, and `SKILL.md` says when
to read each file.

`pnpm test` breaks a copy of the files, one fault at a time, and checks that the gardener finds it.

## When a skill misbehaves

Start from what an agent really did, never from a score given by a model.

1. **Read the session.** Keep the request, the skill called or missed, and the first step that went wrong. Remove client names, secrets and personal
   data before sharing any of it.
2. **Name the failure**, with one of these:
   - _missed trigger_: the right skill was not called;
   - _wrong trigger_: another skill was called, or one was called for nothing;
   - _wrong step_: the right skill, but a step skipped, invented or out of order;
   - _broken rule_: the agent did what the skill forbids.
3. **Turn it into a check**, the first of these that can catch it:
   - a gardener rule, with its test, when the fault shows in the files;
   - a script in the skill's `scripts/`, when a step can be computed instead of reasoned;
   - a sentence in `SKILL.md`, at the step where it went wrong, for the rest.
4. **Replay the same request**, several times and in the same session for both versions: one run proves nothing, and two sessions may not send the
   same context.

5. **Try the correction itself before you publish it.** Agents apply a `Fix:` line or a rule to the letter, across a whole suite. Apply it to an
   example suite, inject the defect it is about, and check that the suite still sees it.

This is done by hand, on a maintainer's machine. No model runs in the CI.

## Writing a page

A page of the book speaks to someone who has never seen the subject. Before writing, read two neighbouring pages in the same language and reuse their
way of introducing things.

1. **Start from the reader's problem**, then a real case: a comment, a log, an error that really happened, with the snippet. A list of features is not
   an opening.
2. **Follow what the reader does**, in their words ("A test is red"), and name the skill or the function after.
3. **Write whole sentences** that say how each one follows from the last (so, but, otherwise). A row of fragments is a note to oneself.
4. **Explain a term where it first appears**, or do without it. Internal words (SUT, gap test, headed) stay in the skills.
5. **Put the catalogue last**, one plain line per entry: what it does for the reader, not how it works.
6. **Check every fact against its source.** An output is copied from a real run. An explanation read in an issue is only what its author thinks: write
   what you observed yourself, and link the issue.
7. **Read it aloud, in both languages.** Each version is written for its readers, not translated word for word. Comments in the code stay in English.
8. **Let the article unfold.** No signpost such as "described below", "seen above" or "as we saw": the reader is reading, and gets there.
