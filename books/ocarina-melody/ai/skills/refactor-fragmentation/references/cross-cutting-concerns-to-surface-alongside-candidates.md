# Cross-cutting concerns to surface alongside candidates

- **Setup / login** — almost always the prime fragment candidate; "log in as DEMO_USERNAME and land on home" is a canonical pre-test fragment.
- **Teardown / logout** — same on the post-test side.
- **Navigate-to-page** — "go to history" or "open the appointment form" if it appears in ≥ 3 scenarios.
- **Component dismissal** — if a `match_page` branch or watcher-adjacent dismissal repeats (cookie banner, "are you sure?" modal), the dismissal steps
  may fragment.
- **Smoke vs main parity** — smoke scenarios often duplicate a slice of a main scenario; smoke is fine to leave alone (smoke wants standalone
  readability), but the duplication is worth surfacing.
