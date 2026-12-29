# Find every artifact the change touches

Grep for the changed REQ ID, element ID, business-rule keyword, and the symbols those imply:

```bash
# Element ID change — find selectors using it
grep -rn "txt_visit_date" src
grep -rn "txt-visit-date" src

# REQ change — find scenarios / strategy entries referencing it
grep -rn "REQ-AUTH-2" .
grep -rn "<known-bug-id>" .

# Gap resolved — find the corresponding intentional-fail test
grep -rn "name=\".*Past date booking" src/tests/scenarios

# Selector text changed — find locators
grep -rn "No appointment\." src/pages
```

Build the affected-artifacts list:

| Artifact class    | Where to look                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POM selectors     | `src/pages/**/*.py` — `_xxx = (By.…, "...")` lines                                                                                                      |
| POM method bodies | `src/pages/**/*.py` — any element access mentioning it (Selenium `find_element` / `execute_script`; Playwright `page.locator(...)` via `driver.submit`) |
| Connectors        | `src/lib/connectors/test_steps/**/*.py` — methods wrapping affected POM operations                                                                      |
| Scenarios         | `src/tests/scenarios/**/*.py` — flows asserting against the changed surface                                                                             |
| Datasets          | `src/tests/scenarios/**/datasets/**/*.py`, inline `*_cases` tuples                                                                                      |
| Strategy doc      | Coverage tables, the suite/campaign tree, expected outcome categories, known-gaps section                                                               |
| Gap inventory     | Entries citing the changed area                                                                                                                         |

Classify each hit:

- **Affected** — the change requires editing this hit.
- **Incidental** — the hit mentions the changed area but the test isn't asserting on the changed surface. Don't touch.
