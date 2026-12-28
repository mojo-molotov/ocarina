# Surface — structured table

Output:

```markdown
# Latest screenshots — `<dir>` (top N by mtime)

| #   | Modified               | Type       | File                 | Test                                                             | Step (success / failure log line)    |
| --- | ---------------------- | ---------- | -------------------- | ---------------------------------------------------------------- | ------------------------------------ |
| 1   | 2026-05-15 18:42:30    | PASS       | PASS_a1b2c3.png      | Logout - Session Cleared (via sidebar link)                      | Homepage displayed — session cleared |
| 2   | 2026-05-15 18:42:28    | PASS       | PASS_b2c3d4.png      | Logout - Session Cleared (via sidebar link)                      | Logged out                           |
| 3-6 | 2026-05-15 18:41:50–53 | FAIL burst | FAIL_e5f6a7_1..4.png | Logout - Back-button does not restore authenticated history view | (failure act — autoscreen burst)     |
| 7   | 2026-05-15 18:41:48    | PASS       | PASS_c4d5e6.png      | Logout - Back-button does not restore authenticated history view | Navigated back via browser history   |
| ... | ...                    | ...        | ...                  | ...                                                              | ...                                  |
```

Always include:

- **Modified** — the mtime. This is what made the file land in this listing.
- **Type** — `PASS` or `FAIL burst` (group the four together).
- **File** — basename (the UUID is fine; the user doesn't need the full path in the table — they can ask).
- **Test** — from the log line.
- **Step** — the success or failure message, which describes what the act was doing.

Mark each row by its cross-reference outcome: **(earlier run)** when an older `.ocarina_logs_*` root names the shot, **(no log)** when no root does
(orphaned — a probe or a manual click). A row with neither marker is confirmed fresh — it belongs to the run named by `$latest_logs`.
