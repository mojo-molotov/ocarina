# Canonical source layout

```
src/
├── constants/                          urls, credentials, transient_errors
├── pages/                              POMs (one file per page) + components/ for shared UI
│   └── <page>.py                       _<verb>_dispatchers: dict[str, Effect] declared here, if any
├── lib/
│   ├── connectors/test_steps/<feature>.py   thin closures around POM methods
│   └── ext/ocarina/adapters/...             optional project wrappers of Ocarina's TestSuite / TestCampaign
└── tests/
    ├── cycles/<cycle>.py               TestCycle(smoke_tests_campaigns=[...], campaigns=[...])
    ├── campaigns/<feature>.py          create_<feature>_campaign(...) factory → TestCampaign(name=, suites=[...])
    ├── suites/<feature>/<suite>.py     create_<suite>_suite(...) factory → TestSuite(name=, tests=[...])
    └── scenarios/
        ├── _fragments/                 reusable pre/post fragments
        └── <feature>/
            ├── <scenario>.py           one scenario per file; test = create_selenium_test(...) at the bottom
            └── datasets/<name>.py      Sequence[Case] tuples for data-driven families
```

Three structural facts the skill relies on, regardless of project naming:

1. **The project may wrap Ocarina's classes.** A local adapter (e.g. under `lib/ext/ocarina/adapters/`) wrapping `TestSuite` / `TestCampaign` is a
   common pattern. Adapters are transparent for topology purposes — same `name=`, same `suites=` / `tests=` semantics — but mean a literal-text grep
   for `TestCampaign(` and `TestSuite(` only finds the constructors inside the factory files, not in the cycle file. Follow imports.
2. **The cycle file calls factories, not constructors.** Walk the import graph: cycle → `create_<x>_campaign()` →
   `TestCampaign(name="...", suites=[create_<y>_suite(...), ...])` → `TestSuite(name="...", tests=[<test bindings>])` →
   `tests/scenarios/<feature>/<scenario>.py` → `<scenario> = create_selenium_test(name="...", ...)`.
3. **Tests bind at module level at the bottom of the scenario file.** Either `test_<x> = create_selenium_test(...)` (single test) or
   `<x>_tests = [create_selenium_test(name=<name-helper>(case), ...) for case in <cases>]` (data-driven). Suite files import these bindings and pass
   them in `tests=[...]`.
