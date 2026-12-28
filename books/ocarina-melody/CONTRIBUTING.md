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
   same context. [Issue #6](https://github.com/mojo-molotov/ocarina-holy-book/issues/6) shows such an experiment, with its mistakes.

This is done by hand, on a maintainer's machine. No model runs in the CI.
