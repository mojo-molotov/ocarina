# Examples

### Good — canonical commit with a dispatcher (do **not** surface)

`LoginPage.submit_login` and `AppointmentPage.submit` (see the worked examples at the top of this file). Each declares `_submit_dispatchers` and
selects via `random.choice`. Multiple paths covered; missing paths are documented (Enter-on-`txt_visit_date` is intentionally absent because of the
datepicker intercept).

### Violation — would surface as **High**

```python
# hypothetical SearchPage
class SearchPage(...):
    _btn_search = (By.ID, "btn-search")

    def submit_search(self) -> SearchPage:
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._btn_search)
        ).click()
        return self
```

`submit_search` is hardcoded to a click. An Enter-on-focused-button regression in the search form would silently slip past this. Report would propose:

```python
self._submit_dispatchers: dict[str, Effect] = {
    "click_search_button": lambda: (
        WebDriverWait(self._driver, timeout)
        .until(ec.element_to_be_clickable(self._btn_search))
        .click()
    ),
    "enter_on_focused_search_button": lambda: (
        WebDriverWait(self._driver, timeout)
        .until(ec.element_to_be_clickable(self._btn_search))
        .send_keys(Keys.ENTER)
    ),
    # If SearchPage has a `_txt_query` text input that doesn't have a widget
    # intercepting Enter, also add:
    "enter_on_query_field": lambda: (
        WebDriverWait(self._driver, timeout)
        .until(ec.element_to_be_clickable(self._txt_query))
        .send_keys(Keys.ENTER)
    ),
}

def submit_search(self) -> SearchPage:
    self._submit_dispatchers[
        random.choice(list(self._submit_dispatchers.keys()))  # noqa: S311
    ]()
    return self
```

### Borderline — would surface as **Maybe**

`HistoryPage.click_go_to_homepage` (worked example): an `<a>`-tag click on the empty-history "Go to Homepage" button. A click is the user-canonical
path; Enter on the focused anchor is also a valid user action. Report would note the path is single-click, flag it as Maybe, and let the user decide
whether the symmetry warrants a 2-path dispatcher here.
