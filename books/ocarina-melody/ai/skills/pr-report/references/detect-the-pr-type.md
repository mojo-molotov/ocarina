# Detect the PR type

Run these against the branch (assume `main` is the base, override as needed):

```bash
# 1. What changed at all?
git diff --stat main..HEAD

# 2. Did any test get added / removed / renamed / moved? (The hard signal of a test-strategy PR.)
git diff --name-status main..HEAD -- 'src/tests/scenarios/**' 'src/tests/suites/**' 'src/tests/campaigns/**' 'src/tests/cycles/**'
git diff main..HEAD -- 'src/tests/scenarios/**' | grep -E "^[+-].*create_(selenium|playwright)_test\(name="

# 3. Was a suite / campaign / cycle wired differently? (Same hard signal.)
git diff main..HEAD -- 'src/tests/suites/**' 'src/tests/campaigns/**' 'src/tests/cycles/**'

# 4. Doc-only?
git diff --name-only main..HEAD | grep -v '\.py$' | wc -l
git diff --name-only main..HEAD | grep '\.py$' | wc -l

# 5. Bug fix sized?
git diff --stat main..HEAD | tail -1   # one or two files, small delta → likely fix
```

Decision tree:

| Signals                                                                                                                                                                                               | PR type           | Template                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| New / deleted / renamed scenario; added/removed `create_*_test(name=` (selenium/playwright); suite/campaign membership changed                                                                        | **Test-strategy** | The existing `CLAUDE.md` "PR descriptions" section — `## Summary` + `## Test plan` + hierarchy slice |
| None of the above; changes concentrate in `src/pages/`, `src/lib/`, `src/constants/`, or scenario _internals_ (screenshots, dispatcher additions, type fixes, mechanical renames) with no flow-change | **Refactor**      | The refactor template below                                                                          |
| Small targeted diff fixing a specific defect; failing test or bug reference; no test-shape change                                                                                                     | **Bug fix**       | The bug-fix template below                                                                           |
| Only `.md` files changed                                                                                                                                                                              | **Doc-only**      | The doc-only template below                                                                          |
| Two patterns at once (the common case is _refactor + the test that proves it_)                                                                                                                        | **Mixed**         | Lead with the dominant frame (usually refactor); fold the other into a sub-section                   |

Tricky case: a PR that edits _many_ scenario files but doesn't add/remove tests (e.g. the screenshots-per-`drive_page` rollout). Those scenarios
changed, but the _test shape_ didn't — it's a refactor, not a test-strategy PR. Frame as refactor.
