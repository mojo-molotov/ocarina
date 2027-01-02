# @ocarina/dashboard

Turns the runs of [Ocarina](https://github.com/mojo-molotov/ocarina) into a static site: results, screenshots, flaky tests, browser crashes, warnings. No server, no dependency.

[Live demos](https://mojo-molotov.github.io/ocarina/demos/) · [What's new in 0.4.2](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/CHANGELOG.md#042)

```bash
npx @ocarina/dashboard .reports/runs --output site
```

Open `site/index.html`. Build again into the same folder after the next run: the previous runs stay, 5 by default. `--keep 50`, `--keep-days 30` and `--keep-mb 900` set other limits, `all` takes one away, and the site remembers them. The manifests are never removed.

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

## Translations

English (`en`) is the default. French (`fr`) ships with the package:

```bash
npx @ocarina/dashboard .reports/runs --output site --locale fr
```

For any other language, copy `dist/locales/en.json` to a file named after its BCP 47 tag (such as `it.json`, `pt-BR.json`, or `ar.json`), translate its values, and pass the path:

```bash
npx @ocarina/dashboard .reports/runs --output site --locale it.json
```

In code: `buildDashboard({ inputs, output, locale: 'it.json', rtl })` (or `{ locale: 'it', messages, rtl }`).

To validate a translation file without building a site:

```bash
npx @ocarina/dashboard --check-locale it.json
```

- **Format:** flat JSON with dotted keys and a small ICU MessageFormat subset: `{name}`, `{n, plural, …}` (with `#`), and `{x, select, …}`.
- **Strict checks:** the file must be a flat object of non-empty strings providing every key of `en.json`, with matching variables, `select` branches, and all plural categories required by the target language (`Intl.PluralRules`). All errors are aggregated by category and stop the build before writing. Unknown keys emit a warning (with close-match suggestions) and are ignored.
- **Formatting & RTL:** `<html lang dir>`, numbers, percentages, durations, lists, and sorting follow the chosen locale via native `Intl`. Text direction is automatic by default and can be forced with `--rtl true` / `--rtl false` (or `rtl: true | false` in `buildDashboard`). Only the interface is translated; test names, steps, and error messages stay as recorded by the run.

## For your own tools

- `reports.json`: the list of the runs, with their figures, and the limits you chose (`retention`).
- `runs/<run_id>/data.json`: the whole manifest of the run, even the fields that the page does not show. The "Raw JSON" button opens it.
- `fingerprints.json`: what the similarity of the screenshots is computed from. Each one is read once, when it arrives: you can compress the images of the site afterwards, under the same names, and the percentages stay those of the originals.

In code: `import { buildDashboard } from '@ocarina/dashboard'`.
