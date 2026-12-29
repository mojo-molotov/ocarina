# §6 first (the cycle tree)

Open the cycle file. The constructor typically passes factory _calls_, not literal objects:

```python
return TestCycle(
    name=<CYCLE_NAME>,
    smoke_tests_campaigns=[create_<smoke_x>_campaign(drivers_pool=...)],
    campaigns=[create_<x>_campaign(drivers_pool=...), create_<y>_campaign(drivers_pool=...), ...],
    # mode=... — optional; default is fail-fast-on-first-smoke-campaigns-sequence-fail
)
```

Walk every factory called by the cycle:

```bash
# Cycle → campaigns (imports)
rg -n 'import create_\w+_campaign' src/tests/cycles
# Each campaign file → its TestCampaign(name="...", suites=[...]) literal
rg -nA 10 'def create_\w+_campaign' src/tests/campaigns
# Each suite factory → its TestSuite(name="...", tests=[...]) literal
rg -nA 20 'def create_\w+_suite' src/tests/suites
```

Pull `name=` and the `suites=` / `tests=` lists from each literal constructor. The list members are imports — that's the next level down. Recurse
until you hit `create_selenium_test(...)` calls (the leaves).

Render the tree as ASCII with smoke gate clearly separated from main:

```
<CYCLE_NAME> Cycle
  │
  ├─ Smoke gate (fail-fast — skips main run if this fails)
  │    └─ <smoke campaign name>
  │         └─ <suite name>
  │              └─ <test name from create_selenium_test(name=...)>
  │
  └─ Main (runs only if smoke passes)
       ├─ <campaign name>
       │    ├─ <suite name>          — <one-line tagline of contents>
       │    └─ <suite name>          — <one-line tagline>
       └─ …
```

Annotate each leaf with a short tagline. Don't enumerate every test name — that's §5's job.

If `mode=` is set on `TestCycle(...)` and is non-default (`fail-fast-on-first-smoke-campaigns-sequence-fail`), call it out:
_"`mode='wait-for-all-smoke-tests'` — all smoke campaigns attempt regardless of the first failing."_
