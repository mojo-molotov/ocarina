# Guardrail hooks

A rule in `CLAUDE.profile.md` can be forgotten. A `PreToolUse` hook refuses the action before it runs. It is optional: offer it, show the
configuration, and **let the user install it**.

## Choose the groups

| Group     | What it refuses                                                                                                      | Offer it when                                                       |
| --------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `verify`  | `--no-verify`, `--no-gpg-sign`, `commit -n`, `core.hooksPath`, `SKIP=`, `HUSKY=0`                                    | always                                                              |
| `push`    | A push to `main`, `master`, `production` or a release branch (`release/x`, `release-2.0`); a forced push; a deletion | Change surface: delivery branch                                     |
| `ci`      | Changes of the workflows, `CODEOWNERS`, the GitLab, CircleCI, Azure and Jenkins files                                | Change surface: delivery branch, sandbox                            |
| `reviews` | Comment, review, merge, close or edit on GitHub                                                                      | Autonomy: run with sign-off, surface only                           |
| `api`     | `gh api` calls that write, and GraphQL. Reading stays allowed                                                        | Same                                                                |
| `create`  | New pull requests, issues and releases                                                                               | Autonomy: surface only                                              |
| `run`     | `python src/main.py`, a run against the SUT                                                                          | Autonomy: run with sign-off, **and every session without a person** |

`run` makes one rule hold when nobody is there: a new dataset is approved before the run, never after. Without it, "I ran it, please validate" is one
command away.

## Install

1. Copy `scripts/agent_guard.py` of this skill to `.claude/hooks/agent_guard.py` in the suite.
2. Add this to `.claude/settings.json`, with the chosen groups:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|PowerShell|Edit|Write|NotebookEdit",
        "hooks": [
          {
            "type": "command",
            "command": "python3",
            "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/agent_guard.py", "--block", "verify", "push", "ci"],
            "onFailure": "block",
            "timeout": 10
          }
        ]
      }
    ]
  }
}
```

3. Try it: ask the agent to run `git commit --no-verify`. The answer must start with `BLOCKED`.

`onFailure: "block"` needs Claude Code 2.1.295 or later. Without it, a wrong path or a missing Python lets every action through. On Windows, write
`python` if `python3` does not exist.

## Open a group for one session

A person starts the agent with the group:

```bash
OCARINA_GUARD_ALLOW=push claude
```

The hook inherits this variable from the program that starts it. The agent cannot add it from inside a command, and it ends with the session. No file
to forget, no group left open. The guard also refuses changes of itself and of `.claude/settings*.json`, whatever is open.

## What it does not stop

It reads the text of commands. It stops a habit or a mistake, not somebody who wants to get round it: a script written then started, `git apply`,
`python -c`, an alias, a variable, another program that calls the GitHub API. The real barriers are on the server: branch protection, a token with few
rights, required reviews.

It also knows nothing of the reason. The secret header that the owner of a protection gives to the tests is authorised; hiding automation from that
protection is not. No hook sees the difference: the profile says it.

## Other agents

Read on 29 December 2026 in the documentation of each one. **Only Claude Code was tried with this script.**

| Agent          | Before a tool runs                                                                    | Where                   |
| -------------- | ------------------------------------------------------------------------------------- | ----------------------- |
| Claude Code    | `PreToolUse`, exit code 2 refuses                                                     | `.claude/settings.json` |
| Codex          | `PreToolUse`. The user must trust the hook first; an error can let the action through | `.codex/hooks.json`     |
| Cursor         | `preToolUse`, `beforeShellExecution`, exit code 2 refuses                             | `.cursor/hooks.json`    |
| GitHub Copilot | `preToolUse`, can refuse                                                              | see its documentation   |
| OpenCode       | Through a plugin, to write                                                            | `.opencode/plugins/`    |
| Any other      | The rules of the profile, in words                                                    | `AGENTS.md`             |
