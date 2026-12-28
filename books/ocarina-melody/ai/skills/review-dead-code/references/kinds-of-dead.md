# The seven kinds of dead

### 1. Dead connector

A connector function under `src/connectors/` (or the project's equivalent) called by no scenario, fragment, or test.

- **Detection**:
  ```bash
  # List every connector function defined
  grep -rnE "^def [a-z_]+\(" src/connectors --include="*.py"
  # For each <fn>, find call sites
  grep -rn "\b<fn>\b" src --include="*.py"
  ```
- **Anchored by**: `CLAUDE.md` → _"No dead connectors"_.

### 2. Dead act / step helper

A helper that builds an `act(...)` chain, exposed for reuse, that no `drive_page` calls.

- **Detection**: same shape as dead connector; the home is `src/connectors/test_steps/` or wherever the project keeps step helpers.

### 3. Dead POM

A page object class in `src/pages/` that no scenario constructs and no other POM composes / inherits from.

- **Detection**:
  ```bash
  # List POM classes
  grep -rnE "^class [A-Z][A-Za-z]+\(.*POMBase" src/pages --include="*.py"
  # Find construction sites for each
  grep -rn "\b<ClassName>(" src --include="*.py"
  ```
- **Caveat**: a base / mixin POM that exists only to be subclassed counts as "live" if any concrete POM subclasses it.

### 4. Dead scenario

A scenario file whose `create_*_test(...)` outputs (`create_selenium_test` / `create_playwright_test`) aren't unpacked into any
`TestSuite.tests=[...]`.

- **Detection**:
  ```bash
  # Tests created
  grep -rnE "= create_(selenium|playwright)_test\(" src/tests/scenarios --include="*.py"
  # Where they're collected
  grep -rn "tests=\[" src/tests --include="*.py"
  ```
- **Caveat**: a data-driven family (list comprehension producing N tests) is one symbol from the wiring side — check the list name, not each test.

### 5. Dead suite / campaign / cycle

A `TestSuite`, `TestCampaign`, or `TestCycle` not referenced by anything higher in the hierarchy. A `TestCycle` not invoked from `main.py` (or the
project's launcher) is dead at the top.

- **Detection**: traverse the hierarchy from `main.py` outward; anything unreached is dead.

### 6. Dead fragment

A scenario fragment in `src/tests/scenarios/_fragments/` (or equivalent) not listed in any `pre_test_scenarios_fragments=` or
`post_test_scenarios_fragments=`.

- **Detection**:
  ```bash
  grep -rnE "^def [a-z_]+\(" src/tests/scenarios/_fragments --include="*.py"
  grep -rn "pre_test_scenarios_fragments\|post_test_scenarios_fragments" src --include="*.py"
  ```

### 7. Dead constant / dataset / helper

A name in `src/constants/`, `src/.../datasets/`, or any utility module that nothing imports.

- **Detection** (Python): `vulture src/` flags unused names quickly; cross-check each hit (vulture has known false positives on Selenium/Playwright
  driver objects and dynamic dispatch). Without `vulture`, fall back to:
  ```bash
  grep -rnE "^[A-Z_]+ = " src/constants --include="*.py"
  # For each <NAME>, look for imports / references
  grep -rn "\b<NAME>\b" src --include="*.py"
  ```
