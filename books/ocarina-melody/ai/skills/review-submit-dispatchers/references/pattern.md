# The pattern

`LoginPage._submit_dispatchers` — 4 paths:

```python
self._submit_dispatchers: dict[str, Effect] = {
    "click_login_button": lambda: (
        WebDriverWait(self._driver, timeout)
        .until(ec.element_to_be_clickable(self._btn_login))
        .click()
    ),
    "enter_on_username_field": lambda: (
        WebDriverWait(self._driver, timeout)
        .until(ec.element_to_be_clickable(self._txt_username))
        .send_keys(Keys.ENTER)
    ),
    "enter_on_password_field": lambda: (
        WebDriverWait(self._driver, timeout)
        .until(ec.element_to_be_clickable(self._txt_password))
        .send_keys(Keys.ENTER)
    ),
    "enter_on_focused_login_button": lambda: (
        WebDriverWait(self._driver, timeout)
        .until(ec.element_to_be_clickable(self._btn_login))
        .send_keys(Keys.ENTER)
    ),
}

def submit_login(self) -> LoginPage:
    self._submit_dispatchers[
        get_rng().choice(list(self._submit_dispatchers.keys()))
    ]()
    return self
```

`AppointmentPage._submit_dispatchers` — 2 paths (no Enter-on-input because `txt_visit_date` has the Bootstrap datepicker intercept):

```python
"click_book_appointment_button": lambda: ...click(),
"enter_on_focused_book_appointment_button": lambda: ...send_keys(Keys.ENTER),
```

Each entry is a path; the public method (`submit_login`, `submit`) picks one with `get_rng().choice` per call. Cycle repetition (`--workers N`
cloning, multiple cycles) covers the full path set across runs — no need to exercise every combination every time.

`get_rng` (`ocarina.infra.run_seed`) gives the generator of the attempt that runs: `--seed` replays its draws. Never `random` itself, and log what was
picked.
