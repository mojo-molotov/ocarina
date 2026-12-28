# The three adaptation paths (the triage)

### Path A — `Watcher` (non-blocking observability)

When the overlay is a **non-blocking** signal that doesn't change the user's flow:

- A `session refreshed` toast that auto-dismisses.
- A telemetry / cookie-consent banner that the user can ignore.
- A console error / warning surfaced as an in-page banner.
- A "new feature!" notification overlay that doesn't block clicks.

These don't break the test (the click still lands), but they **should be observed and reported** so the team knows they exist. The Ocarina `Watcher`
(see `analyse-watcher-flakiness`) is built for exactly this — daemon thread, polls for the overlay, reports + screenshots without interrupting the
test chain.

Recommend `Watcher` when: the overlay is intermittent, doesn't block the next test action, and the team would want to _know_ it appears.

### Path B — `match_page` branch (deterministic dismissal)

When the overlay **does** block the user's flow but is structurally recognizable:

- A cookie-consent banner that hides the page until Accept is clicked.
- An interstitial "are you sure?" modal that intercepts a navigation.
- A login-extension prompt: "Stay logged in? [Yes] [No]".
- A consent gate: "I am over 18".

These need to be **handled deterministically** — the test can't proceed until the overlay is dismissed. Ocarina's `match_page` (see
`<gitignored>/ocarina/.../dsl/testing_with_railway/match_page.py`) is built for this: declare branches, dismiss the overlay when matched, fall through
when it doesn't appear.

Recommend `match_page` when: the overlay blocks the next action, has a stable structure (selector + dismiss button), and appears predictably enough
that a branch can match it.

### Path C — Transient run artifact (no adaptation; cross-reference)

When the overlay is **not** a real UI element but an artifact of the _capture moment_:

- A mid-redirect frame (the screenshot landed during a `302`-then-load).
- A BFcache stale frame (Chrome restored a snapshot of a previous page) — already documented as `§B-BROWSER-1`.
- A driver-level rendering glitch (chromedriver captured before paint).

No Ocarina adaptation fixes this — it's not a UI element to handle. The adaptation is a cross-reference: the symptom already lives in the gap
inventory, or it should be filed as a new entry.

Recommend cross-reference when: the anomaly isn't a real DOM element but a transport / cache / timing artifact.

### The triage at a glance

Two questions decide the path. Render it in the skill's surfaced report so the recommendation is auditable (that Markdown deliverable only; never
commit it into the repo):

```mermaid
flowchart TD
    A["Anomalous frame — overlay present in some runs, not others"]
    Q1{"A real DOM element?"}
    Q2{"Does it block the user's flow?"}
    PA["Path A — Watcher: observe + report, non-blocking"]
    PB["Path B — match_page branch: dismiss deterministically"]
    PC["Path C — transient artifact: no adaptation, cross-reference"]
    A --> Q1
    Q1 -- no --> PC
    Q1 -- yes --> Q2
    Q2 -- no --> PA
    Q2 -- yes --> PB
```
