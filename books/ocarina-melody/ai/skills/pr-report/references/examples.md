# Examples

### Refactor (use the refactor template)

A PR that applies the "every `drive_page` produces a screenshot" rule across all existing scenarios. No test added, removed, or renamed; the test
_shape_ is identical. The PR is a refactor.

Wrong frame: "## Test plan: 31 tests pass locally" + hierarchy slice. Right frame: "**What changed**: 12 scenario files gained `log_and_screenshot`
calls on the act that captures each `drive_page`'s resulting page. **What stayed the same**: every test name, every assertion. **Net delta**: +N
screenshots per test, identical pass/fail."

### Test-strategy (use the test-strategy template)

A PR that splits one back-button test into two — server-side invalidation + BFcache exposure. New tests added; the suite tree shifted. Hierarchy slice
and test plan are exactly what a reviewer needs.

### Mixed — refactor + the test that proves it (lead with refactor)

A PR introducing `pages/components/sidebar.py` (refactor) plus a new `sidebar_navigation.py` test (test-strategy). Lead with the component refactor in
`## Summary`, list the new test under `## What changed`, mention the test in `## Test plan`. A small hierarchy-slice insert under `## What changed` is
fine — but don't make the whole PR look like a test-strategy PR; the dominant change is the refactor.
