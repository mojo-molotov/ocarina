# Item schema (the load-bearing dataset)

Every item carries these fields (extra fields allowed only if the user adds them):

| Field         | Required | Values                                                                                                                                        |
| ------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | yes      | `BL-NNN`, stable, three-digit zero-padded, never reused (or the tracker's native ID — `JIRA-1234`, `gh-#42`)                                  |
| `title`       | yes      | one short line, action-led                                                                                                                    |
| `type`        | yes      | `feat` / `refactor` / `fix` / `doc` / `test` / `audit` / `followup` / `release`                                                               |
| `priority`    | yes      | `P0` (block ship) / `P1` (next) / `P2` (later) / `P3` (nice-to-have)                                                                          |
| `status`      | yes      | `open` / `in-progress` / `done` / `blocked` / `wontfix`                                                                                       |
| `source`      | yes      | where this came from — `session-YYYY-MM-DD`, `TODO: src/.../foo.py:42`, `<gap-inventory> <entry-ref>`, `paste`, `gh issue #N`, `JIRA-1234`, … |
| `description` | yes      | 1–3 sentences. What and why.                                                                                                                  |
| `acceptance`  | optional | what "done" means concretely                                                                                                                  |
| `deps`        | optional | other item IDs this depends on                                                                                                                |

IDs are assigned by reading the highest existing `BL-NNN` in the canonical backlog and incrementing. Don't recycle IDs of items moved to `done` /
`wontfix` — they stay in the file for history.
