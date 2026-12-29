# Surface the catalogue

```markdown
# BFcache-exposure catalogue — `<SUT>` (<date>)

## Authenticated / gated pages enumerated

- `<page>` — gate: `<auth | role | consent | other>`. Sensitivity: `<short note>`.
- ...

## Exposure scenarios

### Logout

- **Page `<name>` → logout → Back**: <observation per existing finding | candidate for new test>.
  - Cross-reference: `§B-BROWSER-1` (history page covered) | new.
  - Test shape: drive `<page>` → logout → `driver.back()` → assert `BackForwardCacheExposureError`-style raise (or whichever assertion shape the suite
    uses for the existing finding).
  - Detection question: <one sentence>.

### Session expiry

- ...

### Role switch (N/A for single-role SUTs; surface as future-checklist item)

### Consent withdrawal (N/A if no consent gates; surface as future-checklist item)

### Record deletion

- **Cancel appointment → Back**: does the appointment-detail page restore? Phantom view of a cancelled record. Cross-reference: not yet covered.

### Draft save / cancel

- ...

### Cross-tab logout

- ...

### Tab restoration

- ...

## Cross-references

- `§B-BROWSER-1` — the existing finding; this skill generalises around it.
- `BackForwardCacheExposureError` (`src/lib/errors.py`) — the non-transient exception used for the existing assertion shape.
- Sister skills: `persistence-attack-ideation §4` (insistent back-navigation), `business-logic-vulnerability-ideation`, `incoherence-attack-ideation`,
  `permission-appropriateness-audit`.

## Recommended next motions

- For each candidate: `empiricism` to observe the SUT's behaviour, then `extend-coverage` to author the test (likely as a Chrome-fail / Firefox-pass
  pair, mirroring `§B-BROWSER-1`).
- For each N/A-future-checklist event: note for the FRD; when the SUT acquires roles / consent, the lens is ready.

## Verdict

<one-line: N candidates, K already covered, J N/A-for-this-SUT, nothing material>.
```

Print the catalogue.
