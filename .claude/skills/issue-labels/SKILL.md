---
name: issue-labels
description: Use this skill when creating, triaging, or updating GitHub issue labels and milestones in ocarina.
---

# Issue labels

Keep labeling lightweight and consistent across `mojo-molotov/ocarina`.
Always check current labels and milestones before adding new ones (`gh label list`, `gh api repos/mojo-molotov/ocarina/milestones`).

## Label taxonomy

Pick labels by combining what applies:

1. **Area** (usually one)
   - `dashboard` — `@ocarina/dashboard` package and generated HTML reports
   - `melody` — Ocarina Melody documentation site and VitePress tooling
   - `report` — Test report schema and manifest format
   - `release` — Releases, publishing, and versioning
   - `tooling` — Linting, formatting, typechecking, and dev tooling

2. **Type** (as needed)
   - `bug` — Something isn't working
   - `enhancement` — New feature or request
   - `cosmetic` — Visual polish, layout, spacing, and copy tweaks
   - `i18n` — Internationalization and translation support
   - `documentation` — Docs improvements
   - `tracking` — Ongoing tracking or exploratory issues

3. **Value** (`roi:*`, one per issue)
   - `roi:high` — High value relative to effort; prioritize
   - `roi:medium` — Balanced value vs effort
   - `roi:low` — Nice-to-have, blocked upstream, or high effort for modest value

4. **Entry point** (optional)
   - `good first issue` — Small, self-contained fix with clear acceptance criteria (e.g., typo, wording, isolated CSS tweak, simple lint cleanup)

Leave Dependabot/language labels (`python`, `javascript`, `dependencies`, `github_actions`, `python:uv`) for automated PRs or when genuinely helpful. Do not invent new labels when an existing one fits.

## Milestones

- Reuse existing milestones (`Dashboard tool`, `@ocarina/dashboard 0.4.0`, `Melody maintenance`, `Python quality & core`).
- Only create a new milestone when a clear batch of work or upcoming version has none.

## Commands

```sh
# Inspect current labels and milestones
gh label list
gh api repos/mojo-molotov/ocarina/milestones --jq '.[].title'

# Update an issue
gh issue edit <n> --add-label "dashboard,cosmetic,roi:high,good first issue" --milestone "@ocarina/dashboard 0.4.0"
```
