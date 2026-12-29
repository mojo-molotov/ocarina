# Build the per-watcher table

| Watcher         | Pass (interval, attached?) | Test body duration (median) | Test body flake rate | Watcher firings on trigger | Cache size at stop | Callback exceptions caught |
| --------------- | -------------------------- | --------------------------- | -------------------- | -------------------------- | ------------------ | -------------------------- |
| `cookie_banner` | 0.5s, attached             | 14.2s                       | 1/5                  | 5/5                        | 3                  | 0                          |
| `cookie_banner` | 0.5s, detached             | 13.8s                       | 0/5                  | n/a                        | n/a                | n/a                        |
| `cookie_banner` | 0.1s, attached             | 18.7s                       | 3/5                  | 5/5                        | 3                  | 0                          |
| `cookie_banner` | 2.0s, attached             | 14.0s                       | 0/5                  | 2/5                        | 1                  | 0                          |

The shape of the table tells you the watcher's safe operating point: the row with healthy test-body duration, low flake rate, and full firings on the
trigger.
