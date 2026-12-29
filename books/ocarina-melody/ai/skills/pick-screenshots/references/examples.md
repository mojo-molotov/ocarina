# Examples

### After a run with both passes and a failure

```bash
ls -t <screenshots-dir>/*.png | head -12
```

Result: 4 FAIL*<uuid>*<1..4>.png (one burst, the back-button BFcache test failing on Chrome as expected — §B-BROWSER-1), and 8 PASS shots from the
surrounding tests. The table groups the four FAIL shots as one event so the listing reads as **5 events**, not 12 unsorted files.

### After a clean run (no failures)

12 PASS shots. The table reads as the journey across whichever tests just ran — one row per `log_and_screenshot` call, mtime descending.

### Sorting trap — what NOT to do

```bash
# wrong — UUIDs sort lexicographically, not by recency
ls <screenshots-dir>/*.png | head -12
```

This returns the _alphabetically-first_ 12 files. For a directory that has accumulated hundreds of runs, those 12 are almost certainly **not** the
most recent. The rule is in the description for a reason.
