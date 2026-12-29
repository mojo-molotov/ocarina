# Examples

### Generate — TODO comment in source

```python
# src/lib/foo.py:42
def normalise(value: str) -> str:
    # TODO: handle the Unicode-NFC edge case once we hit it
    return value
```

→ candidate item:

```markdown
## BL-NNN — Handle Unicode-NFC edge case in `normalise`

- **Type**: followup
- **Priority**: P3 (the TODO doesn't claim urgency)
- **Status**: open
- **Source**: TODO at src/lib/foo.py:42
- **Description**: Existing TODO suggests `normalise` should handle a Unicode-NFC edge case. No current observed defect; track for when the case
  lands.
```

The priority is the audit's guess (P3, because the TODO didn't flag urgency). Surface for the user to bump if needed.

### Generate — gap-inventory entry

A gap-inventory entry like `<entry-ref> — Chrome restores no-store authenticated pages from BFcache.` with a recommendation in the entry (e.g. send
`Clear-Site-Data: "cache", "cookies"` on the logout response). That's SUT-side; not our backlog. The audit surfaces it as **informational** with
`priority: P3`, `type: doc`, description "informational — SUT-side hardening recommendation; covered by the cross-browser red tests on our side."

### Ingest — paste from chat

User pastes:

```
- fix the empty profile page
- add safari to CI matrix
- track Chrome version in artifacts
```

Normalised:

```markdown
## BL-NNN — Fix the empty profile page

- **Type**: <TBD — likely fix>
- **Priority**: <TBD>
- **Status**: open
- **Source**: paste, session-<date>
- **Description**: From user paste. Needs clarification — placeholder gap from the FRD, or a regression?

## BL-NNN — Add Safari to the CI matrix

- **Type**: feat
- **Priority**: <TBD>
- **Status**: open
- **Source**: paste, session-<date>
- **Description**: Currently the matrix is Firefox + Chrome. Safari requires `safaridriver` (macOS-only runners). Cost/benefit tradeoff worth raising.
```

The `<TBD>`s are surfaced to the user; nothing is invented.

### Ingest — Jira export

User exports a Jira filter to CSV; the skill reads it. Per-row mapping (typical):

- Jira `Summary` → `title`
- Jira `Issue Type` → `type` (`Bug` → `fix`, `Story` → `feat`, etc. — surface the mapping for the user to confirm).
- Jira `Priority` → `priority` (`Blocker` → `P0`, `Critical/Highest` → `P0`, `High` → `P1`, …).
- Jira `Status` → `status` (`To Do` → `open`, `In Progress` → `in-progress`, `Done` → `done`).
- Jira `Issue Key` → `source` (e.g. `JIRA-1234`) and keep as the `id` if the project uses Jira IDs as canonical.

Same flow as the paste form: normalise, surface, persist on approval.
