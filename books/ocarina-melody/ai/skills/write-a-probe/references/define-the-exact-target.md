# Define the exact target

List **all four** dimensions explicitly:

| Dimension               | What it means                                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Locator**             | The exact `By.X, "..."` the production code uses. Not an equivalent.                                                                                     |
| **Screen / page state** | The exact page (login, form, history, post-logout homepage, etc.) and the exact state (authenticated / logged out / post-back-navigation / post-reload). |
| **Wait condition**      | What the production code waits on (`element_to_be_clickable`, `presence_of_element_located`, `url_changes`, etc.).                                       |
| **Action**              | What the production code does (`.click()`, `.send_keys(Keys.ENTER)`, `driver.back()`, `driver.refresh()`, `driver.get(...)`).                            |

If the production code reads from a constant (`HISTORY_URL`, `LOGIN_URL`, demo credentials), import the same constants — don't copy the string. The
probe diverging from the constants is exactly the "close enough" trap the rule exists to kill.
