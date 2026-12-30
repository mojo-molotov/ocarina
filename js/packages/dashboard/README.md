# @ocarina/dashboard

Turns the runs of [Ocarina](https://github.com/mojo-molotov/ocarina) into a static site: results, screenshots, flaky tests, browser crashes, warnings. No server, no dependency.

```bash
npx @ocarina/dashboard .reports/runs --output site
```

Open `site/index.html`. Build again into the same folder after the next run: the previous runs stay, 5 by default.

## How long the runs stay

- `--keep 50`: the 50 latest runs. `--keep all`: every run.
- `--keep-days 30`: also removes the runs that started more than 30 days ago. The latest run always stays. `--keep-days all` takes this limit away.
- `--keep-mb 900`: also removes the oldest runs until the site is at most 900 MB. The latest run always stays, with a warning when it is over the limit alone. `--keep-mb all` takes this limit away.

The site remembers all three: the next build follows them without the options. Each build says how many runs it removed. It only removes them from the site: the manifests stay where they are, so a build with a higher limit brings back the runs whose manifests and screenshots you still have.

When there are more workers than tests in a suite, Ocarina adds copies: `[COPY 1] Login`. The pages show them with an icon and a number. `--no-copy-badges`, or `copyBadges: false` in `buildDashboard`, leaves the names as they are.

`--note` writes a sentence at the top of every page. Without manifests, `ocarina-dashboard --output site` draws the site again from the runs it holds: after an update, or to change an option.

## What it needs

Run manifests, that `generate_run_manifest` writes. Without `EventLogger`, a manifest has no screenshots.

## Before you publish

**The site shows every screenshot and the end of the logs.** On a public repository, anyone sees them: hide the secrets on the screenshots first.

[`pages.yml`](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/examples/pages.yml) runs a suite and publishes its dashboard on GitHub Pages. It keeps the site, with its previous runs, on a branch of its own, `dashboard-history`. That branch has a single commit, replaced each time, so the repository does not grow with every run. GitHub Pages holds 1 GB: the workflow stops at 900 MB.

## Theme

```json
{
  "title": "My shop",
  "light": { "accent": "#7a1f3d", "accent-ink": "#ffffff" },
  "dark": { "accent": "#f3a6bf", "accent-ink": "#111111" },
  "fonts": { "title": "Charter, serif" },
  "radius": "8px"
}
```

```bash
npx @ocarina/dashboard .reports/runs --output site --theme theme.json
```

Everything is optional. `title` is the name in the browser's tab, after the result: "4 tests failed out of 36 · My shop". The colors: `bg`, `surface`, `surface-alt`, `ink`, `ink-soft`, `muted`, `border`, `accent`, `accent-ink`, and one for each result: `passed`, `failed`, `skipped`, `flaky`, `crash`, `warning`. A color that makes a text hard to read gives a warning.

## For your own tools

- `reports.json`: the list of the runs, with their figures, and the limits you chose (`retention`).
- `runs/<run_id>/data.json`: the whole manifest of the run, even the fields that the page does not show. The "Raw JSON" button opens it.
- `fingerprints.json`: what the similarity of the screenshots is computed from. Each one is read once, when it arrives: you can compress the images of the site afterwards, under the same names, and the percentages stay those of the originals.

In code: `import { buildDashboard } from '@ocarina/dashboard'`.
