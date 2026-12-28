# Cross-references

- **Upstream** (run before): `assess-ecosystem` (when the FRD is thin or the third-party shape is unclear), `understand-ocarina` (when the team is new
  to the framework's shape), `understand-sut-constraints` (when the SUT's parallel-safety envelope is part of the risk picture).
- **Sibling**: `write-test-strategy` — this skill plans the _investment_; `write-test-strategy` documents the _suite that resulted_. The two coexist;
  one is forward-looking, the other is the rear-view mirror.
- **Downstream** (consumes this plan): `extend-coverage` (for high-weight areas with thin coverage), `update-frd-and-tests` (for §5 open questions
  that resolve via spec clarification), `manage-backlog` (each S/M/L area can be sliced into backlog rows).
- **Deeper-pass successors**: future skills covering ISO 31000 risk-based testing, ISO 25010 quality-model weighting, FMEA-style failure-mode
  enumeration, historical-defect-rate calibration, capacity modelling. Each consumes this naïve baseline as input.
