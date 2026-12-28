# Resolve each dimension to its rule deltas

For each dimension set below "open", write down _which `CLAUDE.md` sections and which skills the setting changes_, concretely:

- Source closed → suspends _"Verify SUT behaviour — read the source"_ and _"Inspect the SUT for gaps"_; verification falls back to browser + contract.
- Live probing off → suspends `write-a-probe` against the SUT; `empiricism` verifies from artifacts and **labels unverified claims as unverified**.
- Real data → redaction on screenshots/DOCX, reports stay in `<named location>`, no real values in names/logs/datasets.
- Air-gapped → suspends `assess-ecosystem` / web fetches / web searches on SUT material; PRs and findings stay private.
- Security narrowed → which test categories are now out of scope.
- Autonomy narrowed → which actions now need sign-off (author / run / any write).
- Change surface narrowed → where work may land; what's never pushed/edited.
