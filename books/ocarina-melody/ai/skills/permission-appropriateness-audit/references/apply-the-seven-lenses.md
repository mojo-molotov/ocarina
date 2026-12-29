# Apply the seven lenses

For each (role pair × resource) or (role × resource) combination, walk the lenses:

- §1 parity: same role-pair, same access? Surface.
- §2 cross-context: roles from different business worlds meeting on a resource? Surface.
- §3 seniority asymmetry: junior > senior? Surface.
- §4 read-all vs read-own: read-all where read-own fits the workflow? Surface.
- §5 write where read suffices: legacy write permissions? Surface.
- §6 implicit roles: roles in tests / code but not in matrix? Surface.
- §7 resource granularity: bundled resources where the business sees distinct ones? Surface.

Filter:

- **Specified-intentional** (silent) — the spec explicitly states the access is deliberate (often with a _why_).
- **Documented-elsewhere** (silent) — already discussed in compliance docs, ADRs, etc.
- **Open question** — surface as a benevolent appropriateness item.
