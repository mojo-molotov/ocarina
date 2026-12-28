# The dependency graph it walks

The Ocarina suite has one formalized dependency chain (`CLAUDE.md`):

```
constants → POMs (selectors = the POM's "contract with the DOM") → connectors → scenarios / fragments → tests → suites → campaigns → cycle
```

Cross-cutting nodes touch many of the above at once: the adapters (`act`, `TestSuite`, `TestCampaign`, `match_page`, `EnvGetters`),
`transient_errors`, the `logs.py` handler factories, watchers, the drivers pool.

The project's conventions — compartmentalisation (one canonical module per literal), POM selectors at the top of the class, thin connectors — exist
**precisely so this walk is bounded**: a changed URL touches one constant, a changed selector touches one POM. Impact analysis cashes in that
discipline. Its corollary: if a change lands on a literal that is _not_ compartmentalised (a URL inlined across five scenarios), the blast radius is
scattered and untraceable — that is itself a finding, cross-referenced to `review-compartmentalisation-leaks`.
