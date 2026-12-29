# Surface — produce the catalog

Use this exact template:

```markdown
# Test-base assessment — <target> (<date>)

## 1. Specs

<one row per artifact: path, what, how to use>

## 2. Existing test code

<rows; group POMs / connectors / scenarios / suite tree>

## 3. SUT artifacts

<rows>

## 4. Project conventions

<rows>

## 5. Constants and configs

<rows>

## 6. Run history

<rows>

## 7. External / user-facing resources

<rows; explicitly mark "not applicable" slots>

## Structural gaps (if any)

- <slot that should exist but doesn't, with one-line rationale>

## Summary

- Specs: N artifacts.
- Test code: K POMs / L connectors / M scenarios / S suites / C campaigns / 1 cycle.
- SUT: live deployment + github source + Ocarina venv.
- Run history (latest): JSON `<file>`, DOCX `<run-id>`, logs `<root>`, screenshots dir.
- External resources: <list of "not applicable" slots, or the populated ones>.
- Structural gaps: <count, or "(none)">.
```

Print the catalog. Default: in chat. If the user wants it persisted, save it to a place they pick — this skill does not write to a default location.
