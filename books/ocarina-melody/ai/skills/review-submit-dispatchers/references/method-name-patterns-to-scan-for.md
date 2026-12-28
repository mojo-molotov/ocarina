# Method-name patterns to scan for

Search POMs for methods matching these patterns — first-pass candidates:

| Pattern                                                  | Generic examples                                   |
| -------------------------------------------------------- | -------------------------------------------------- |
| `submit*`, `*_submit*`                                   | `LoginPage.submit_login`, `AppointmentPage.submit` |
| `confirm*`                                               | (none currently — would qualify if added)          |
| `book*`, `place*`, `send*`, `save*`                      | (generic patterns)                                 |
| `click_*` where the destination of the click is a commit | `HistoryPage.click_go_to_homepage` — borderline    |

The first two rows are **canonical commits**; flag if no dispatcher. The bottom rows are **borderline**; surface as judgment calls.
