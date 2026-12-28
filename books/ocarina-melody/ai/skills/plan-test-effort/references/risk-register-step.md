# §3 (risk register)

For each feature / area (not per requirement — risk clusters above the requirement level), surface:

- The concern in one line — what could go wrong, in plain language.
- Likelihood (low / medium / high) using the table above.
- Impact (low / medium / high).
- Current coverage — name the scenarios that exercise it, or "none yet".

Sources for the concern:

- The gap inventory (defects already seen).
- The structural shape of the SUT (a shared demo account → contention; widget-decorated inputs → interception; back-button + auth → BFcache).
- `understand-sut-constraints` if the SUT looks load-shaped.
- `assess-ecosystem` if third-party dependencies are in the picture.
