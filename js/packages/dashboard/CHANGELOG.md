# Changelog of @ocarina/dashboard

## 0.4.2

- **Tag filters** now list selected tags first. Each remaining tag shows how many tests it would add to the results.
- **Custom translations** need two new headings, `filters.tagsSelected` and `filters.tagsAdd`. Remove the old `filters.tagsDeltaHint` entry.

## 0.4.1

- **Tag filter count clarity & accessibility**: when at least one tag is checked, a contextual hint (`+N = tests added` / `+N = tests ajoutés`) appears at the top of the tag panel, tag names stay readable when the marginal delta is `+0` (only `+0` is muted), and each count includes a localized `.sr-only` ICU plural label for screen readers.

## 0.4.0

- **Translations (`--locale`)**: English (`en`) stays the default, French (`fr`) ships with the package, and any other language can be supplied as a flat JSON file (`it.json`, `pt-BR.json`, `ar.json`…) using a zero-dependency ICU MessageFormat subset (`{var}`, `plural`, `select`). Numbers, percentages, durations, lists, and sorting follow the chosen locale through native `Intl`.
- **Right-to-left (RTL) support (`--rtl`)**: text direction (`<html lang dir>`) is detected automatically from the locale tag and can be forced with `--rtl true` or `--rtl false`. Logical CSS layout, mirrored chevrons/dropdowns/keyboard tab navigation, and LTR-locked timeline axes keep RTL pages readable.
- **Strict catalog validation (`--check-locale`) & `--help`**: `--check-locale <name>` validates a translation file without building. All errors are aggregated by category (structure, missing keys, ICU syntax, variables, select branches, CLDR plural categories), partial translations stop the build with no silent fallback to English, and unknown keys emit warnings with typo suggestions. Added `-h` / `--help`.
- **Graphs & Timeline filter clarity**: an active filter banner explains what is filtered above Graphs (with an expandable matching tests list) and Timeline, the run history trend chart notes when it is not filtered, Slowest tests shows the top 5 by default with a "Show all N tests" toggle, and untimed skipped tests appear as "Skipped" without duration.
- **Tag filter counts**: when at least one tag is checked, checked tags keep their own count under the current search and status filter while unchecked tags show the `+N` tests they would add (with `+0` visually muted when already covered).
- **Split layout & History spacing**: Expected and Actual always stack in split view, "Copy error" switches to its compact corner icon at 1200px and below in split view, and the History pagination sits closer to its table.

In code: `buildDashboard` takes `locale` and `rtl`. The package also exports `checkLocale`, `formatLocaleReport`, `directionOf`, `resolveLocale`, `LocaleError`, and `BUILTIN_LOCALES`.

## 0.3.8

- **"Copy error"** shows its icon again on a narrow window. The button kept the second column of the wide card, so it shrank to the padding and the icon had no room.
- **Expected and Actual** of a failed check sit one under the other when the window is 1000px wide or narrower. They stay side by side above that.

## 0.3.7

- **The attempts of a retried test** are always one under the other, at any window width. They used to sit side by side, in a strip that scrolled, from 1000px. The arrows are gone with it.
- **"Copy error"** is an icon in the top right corner of the card on a narrow window, like the copy button of a code block. It turns into a check once copied.

## 0.3.6

- **Expected and Actual** of a failed test run under the "Copy error" button, across the full width of the card. They stopped short of it on a wide window.

## 0.3.5

- **Expected and Actual** of a failed test are under the "Copy error" button, not above it.
- **The attempts of a retried test**, side by side, share one height. They stack when the window is narrower than 1000px.

## 0.3.4

- **A failed test shows what was expected and what was seen**, side by side under its message, and so does each attempt that was retried, when the run says them (Ocarina 1.4.0). "Copy error" takes them too.

## 0.3.3

- **The numbers of the status filters** (All, Failed, Flaky…) follow the search and the tags. They always showed those of the whole run. A status with no test to show is disabled.
- **The run details of a test** (Campaign, Suite, Duration…) are in aligned columns: two on a phone, three where there is room. Each one took the width of its text, and nothing was aligned from one line to the next.

## 0.3.2

- **In the screenshot viewer**, the Back and Forward buttons of the browser close the viewer, and go to the previous or the next view. They used to change the view behind the open viewer.
- **The list of runs** shows every difference with the previous run, such as "+2 failed" and "−2 skipped", one on each line, in its own color. It only showed the first one. The sentence at the top of a run names them all too.

## 0.3.1

- **The Graphs view** writes every duration the same way: "1 min 5 s". One of its two charts said "1m 5s".
- The code is now checked by a linter. The rest works as in 0.3.0.

## 0.3.0

**Breaking**: the dashboard needs Node.js 26, no longer 24. The [example workflow](examples/pages.yml) asks for it.

Its sites, its options and its code stay the same.

## 0.2.1

- **In the screenshot viewer**, the buttons and the screenshot stay in place when the "99% similar" label appears or goes away. Below 900 px, the label is shorter, and leaves its room to the title.

## 0.2.0

**Breaking**: the site keeps 5 runs by default, not 20. The next build of a site without `--keep` removes the others: pass `--keep 20` to keep them.

- **New limits**: `--keep-days` removes the runs that are too old, `--keep-mb` keeps the site under a size, and `all` takes a limit away. The latest run always stays.
- **The site remembers the limits**: the next build follows them without the options. Each build says how many runs it removed.
- **On a phone**: swipe from one screenshot to the next, which slides in under the finger. The page behind the viewer no longer scrolls. The button that closes the viewer stays in the top right corner, whatever the length of the title.
- **On GitHub Pages**: the [example workflow](examples/pages.yml) keeps the previous runs on a branch, `dashboard-history`, and no longer in a cache that goes away after 7 days.
- **What folds shows it**: the suites of the campaigns view and the slowest tests get an arrow, and the open list of passed tests says "Hide".
- **Similar screenshots**: the note uses the singular when there is only one.

In code: `buildDashboard` takes `keepDays` and `keepMb`, `keep` also takes `'all'`, and the result has `removed`. `reports.json` has `retention`.

## 0.1.0

The first version: a static site of the runs, with their results, screenshots, flaky tests, browser crashes and warnings.
