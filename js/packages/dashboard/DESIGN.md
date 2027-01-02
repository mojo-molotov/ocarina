# How the dashboard is made

## Choices

- **Static pages, no server, no runtime dependency.** Each run is one HTML file. The tests are in the HTML: the page reads without JavaScript, which only adds the filters, the theme and the zoom.
- **One input: the run manifest** (`schema_version: 1`), written by Ocarina. The dashboard never reads the logs or guesses from the dates of the files. Another version of the schema is refused.
- **The site is its own archive.** `runs/<run_id>/data.json` is enough to draw a run again, so a new version of the dashboard also refreshes the old runs.
- **Ocarina stays pure Python.** `generate_dashboard` calls a command, and a missing Node.js is a warning.

## Files

| File             | Job                                                         |
| ---------------- | ----------------------------------------------------------- |
| `manifest.ts`    | Checks a manifest, and counts                               |
| `theme.ts`       | Colors, fonts, contrast. The only file that names a color   |
| `style.ts`       | Layout                                                      |
| `page.ts`        | A run as a page                                             |
| `build.ts`       | Reads, copies the screenshots, writes, removes the old runs |
| `client/main.ts` | Filters, theme, zoom                                        |

## Rules

- **Flaky and browser crash are never added up.** A crash says nothing about the application.
- **What is not known is written "Unknown"**, never 0. A missing screenshot says so.
- **A status is always written**, never only a color. Colors are only used for a status.
- **The similarity is that of the original screenshots.** It is computed before any compression, and kept in `fingerprints.json`: a lossy image can hide the pixel that changed.
- **Only images are copied**, checked by their content: a path in a manifest could lead to any file, and the site may be public.
- **The viewer opens on the whole screenshot**, never enlarged past its own size. Only when that would make a strip narrower than 320 px, for a very long page, it scrolls instead.
- **The status filters come first, above the search, the tags and the sort.** The count and the reset are one block at their far right. The filters wrap beside it, never the block itself. On a phone the fields come first, with the reset beside the search; the status filters are tabs, not boxes, right above what they change, in even rows that fill the width; and the count is on the line of the first heading, at the right. That line is at the same place in every tab and with every filter, even without a heading.
- **On arrival, a default never passes for the choice of the address**: nothing is highlighted until the script knows, then the right one shows at once, without a slide.
- **Every field has a visible label, outside it**, below the field on the last row of its block, above it on another row: a placeholder leaves with the first letter, and a label inside a menu cuts its value. Fields side by side answer to the mouse in the same way.
- **A test matches if it has any selected tag** and passes both the text search and the status filter. With no tags selected, only the search and status apply. All facet counts cover every page of results.
- **Each tag’s own count applies the search and status filters and ignores the tag selection.** With no tags selected, every tag shows this count. Selected tags keep it under "Selected". A test with two selected tags counts toward both totals and appears once in the results.
- **Once a tag is selected, each remaining tag shows how many tests it would add** under "Add (+N tests added)". The `+N` counts only tests that match the search and status and have none of the selected tags. If 3 of a tag’s 5 matching tests are already visible, it shows `+2`. At `+0`, only the count is muted.
- **Each status count applies the search and selected tags and ignores the current status.** It shows how many tests would match if that status were chosen. At zero, the button keeps its width and position and uses `aria-disabled` so it can retain focus.
- **A test opens where it was clicked.** Every tab shows it in its own place, and keeps the tab, the filters and the sort: a row opens under itself, and what is too small for that (a block of the time axis, a card) opens it in the same card. An open row takes the whole width; only its neighbour of the same pair moves.
- **The whole JSON of a run is kept and one click away** ("Raw JSON", beside the result). What this version does not know is kept too.
- **The address says what is shown**: the tab, the layout, the filters, the tags, the sort, the search, and the page of each list, as `#mode=campaigns&tag=auth&tag=smoke&page=2`. Defaults are not written, and a wrong value is ignored. Another tab or page adds a step to Back; a filter does not.
- **Resizing the window never closes what the reader opened**, nor loses the test being read.
- **No tooltip without a mouse**, not even the browser's own `title`: a tap would leave it over the page. What it says is never needed to understand.
- **A shadow is black in the dark theme**, never the color of the text: that is a glow.
- **One space between the blocks** (`--block-gap`): from the labels to the results, before the last runs, before the flaky tests, before the footer.
- **Facts that wrap are a grid**, never a row that wraps: equal columns, and a number of columns that leaves no hole.
- Dates are in UTC, and say so.
- Every button is at least 44 px high, and nothing needs a mouse over it.
- **The bar never hides a tab.** It is one line, always in sight. `main.ts` measures it and takes the widest layout that holds: everything; the date moved into the page; the tabs in a menu, behind a ☰ button. Never a fixed width: the names and the fonts change with the theme, and the reader changes the size of the text.
- **The menu is also used with a mouse**, in a narrow window: each row answers to hover, press and keyboard focus over its whole width.
- **The gutters of the bar are measured on what is drawn**, not on the boxes: an icon has 13 px of nothing on each side of its 44 px. The same gutter everywhere in a group.
- **The bar has no home button and names no product**: the first tab is the home, and an older run links to the latest one. The theme's `title` is only in the browser's tab.
- **To look at a change of the bar**, resize a window from 320 to 1400 px and back, then again with a text of 200 %. A few screen sizes are not enough: the faults are between them.
