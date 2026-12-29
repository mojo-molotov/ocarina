# What does NOT count

Some same-name shapes are not collisions — call them out so the audit doesn't surface noise:

- **A single-suite campaign deliberately mirroring on purpose** because the campaign is a thin wrapper for a hard structural reason (e.g. it has to
  exist for the cycle's smoke-gate machinery to attach to it). Surface as a candidate, but the user may legitimately keep it.
- **A name that's the FRD's own term for the feature** and the suite genuinely covers _all_ of it (no other suites in the campaign, no second axis
  available). That's the "one-segment" case — surface it as low-confidence; a rename to a generic segment label ("Happy paths", "Baseline") is usually
  still an improvement on the mirror, but the user may judge that the mirror is honest about the structure and keep it.
- **The cycle itself sharing a name with its top campaign** in projects with only one campaign. That's a different antipattern (the cycle is
  underused) but it's not _this_ one.
