# Format on disk — `BACKLOG.md` (the conventional form)

One H1, one section per item (H2). Status filter at the top so a reviewer sees open work first:

```markdown
# Backlog

> Living list of open follow-ups, hardening items, and gaps. Don't track in two places — if it ends up here, the conversation about it points here.
> `done` and `wontfix` items stay for history.

## BL-001 — Run full Firefox+Chrome matrix on `main` HEAD as the release baseline

- **Type**: release
- **Priority**: P0
- **Status**: open
- **Source**: session-YYYY-MM-DD (release-hardening review)
- **Description**: The last four PRs merged with delta runs only. A canonical e2e workflow dispatch on `main` HEAD is the release baseline. Expected
  outcome: the documented intentional gap fails + the cross-browser BFcache reds, nothing else.
- **Acceptance**: GA dispatch on `main` HEAD; both browsers complete; only documented reds.

## BL-002 — Eyeball a generated DOCX proof after the screenshot-per-`drive_page` change

- **Type**: audit
- **Priority**: P1
- **Status**: open
- **Source**: session-YYYY-MM-DD (maturity review)
- **Description**: The screenshot-per-`drive_page` rule landed on every scenario, but no human has opened a generated DOCX to confirm it reads as a
  coherent journey. Pick one rich scenario and read its DOCX end-to-end.
- **Acceptance**: User opens one DOCX; confirms the page sequence reconstructs the journey; or files a follow-up `audit` item if it doesn't.

## BL-003 — done — Cover the sidebar Login link

- **Type**: test
- **Priority**: P1
- **Status**: done
- **Source**: session-YYYY-MM-DD
- **Description**: The sidebar Login link (logged-out state) had no test; a new scenario closes the gap. Landed in `main` `<sha>`.
```

The exact rendering can wobble (a single big table for all items is fine for short backlogs; the H2-per-item form scales better); the **fields and IDs
must be stable**.

### Other on-disk forms

Same schema, different storage:

- **Jira** — map `type` → Issue Type, `priority` → Priority, `status` → Status, `source` → custom field or labels, `acceptance` → Acceptance Criteria.
- **GitHub Issues** — map `type` and `priority` to labels (`type:fix`, `priority:P1`), `status` to open/closed + labels, `source` to a line in the
  body, `acceptance` to a checklist in the body.
- **Confluence** — one row per item in a single table page; columns match the schema.
- **JSON / CSV** — one object/row per item, fields as keys/columns.

When the user's project uses one of these, ingest and emit in that shape; don't force a Markdown file alongside.
