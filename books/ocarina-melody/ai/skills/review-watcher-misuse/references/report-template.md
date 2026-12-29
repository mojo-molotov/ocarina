# Surface the findings

````markdown
# Watcher-misuse review

## Watchers reviewed

- `<name>` — callback at `<file>:<line>`, attached to `<scenario(s)>`.
- ... (or "none — nothing to audit; checklist applies to future PRs")

## Misuses

### `<watcher name>` — `<file>:<line>`

- **Misuse class**: §1 positive-shaped | §2 unconditional | §3 neutral wording | §4 mixed polarity.
- **The call site**:
  ```python
  <verbatim quote of the report() line + its guard, 3–5 lines of context>
  ```
````

- **Why it's a misuse**: <one sentence>.
- **Recommended fix**:
  - §1 → move the check into the test body as an assertion; delete the watcher branch (or delete the watcher if that was its only purpose).
  - §2 → drop the call; if the trace matters, use the logger directly.
  - §3 → rephrase the message to be explicitly warning-shaped (suggested: `<rephrased message>`).
  - §4 → delete the positive branch.

(One block per misuse.)
