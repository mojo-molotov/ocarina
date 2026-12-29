# What "different identifier" means here

The audit hunts for URL-shaped resource references the user _might_ be able to guess. Useful patterns:

- **Sequential integer**: `…/appointment/123` → `…/appointment/124`.
- **Date-based**: `…/visits/2026-05-15` → `…/visits/2026-05-14` (often used for daily reports).
- **Padded sequential**: `…/invoice/00045` → `…/invoice/00046` (leading-zero formats).
- **Slug-based with predictable shape**: `…/profile/jdoe` → `…/profile/janedoe`.
- **Date + ID combination**: `…/report/2026-05-15-001` → `…/report/2026-05-15-002`.
- **URL-embedded "scope"**: `…/team/mine/orders` → `…/team/all/orders`.

When the SUT uses opaque random IDs (UUIDs, signed tokens), most of these patterns don't apply — the audit still surfaces _whether opaqueness is the
only barrier_, which is a useful question for the team to acknowledge.
