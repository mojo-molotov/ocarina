# Examples

### High — POM SUT claim drift

```python
# AppointmentPage.logout (historical)
def logout(self) -> AppointmentPage:
    """Log out by navigating directly to the logout URL.

    Same observable behaviour as clicking the sidebar logout link, without
    the jQuery dispatch race that proved unreliable in headless Chrome.
    """
    self._driver.get(LOGOUT_URL)
```

The comment claims a _jQuery dispatch race_ makes the sidebar path unreliable in headless Chrome. A probe (`gh api` on the rendered HTML + a
clean-Chrome session) shows the Logout link is a plain `<a href>` — no jQuery dispatches the navigation. The comment is wrong; the "race" was the
Chrome password-breach modal misdiagnosed. The audit's report cites the probe evidence; the user decides whether to rewrite the comment or restore the
missing context elsewhere (in the codebase, the comment was already corrected when `Sidebar.logout()` moved off `AppointmentPage`).

### High — `Flow:` mismatch

```python
"""Book an appointment.

Flow:
  open appointment form → fill → submit → verify confirmation

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

def _scenario(driver, logger):
    chain = [
        drive_page(
            act(on_appointment, open_appointment_page)...,
            act(on_appointment, fill_appointment(...))...,
            act(on_appointment, submit_appointment)...,
        ),
        drive_page(act(on_confirmation, verify_booking_confirmed)...),
        drive_page(  # ← this drive_page is not in the docstring's Flow:
            act(on_history, open_history_page)...,
            act(on_history, verify_booking_in_history(...))...,
        ),
    ]

    return chain
```

The docstring stops at `verify confirmation`; the actual flow continues to history. Drift. Recommendation: extend the docstring's `Flow:` arrows to
match.

### Maybe — rationale drift

```python
# create_drivers_pool.py
# Disable the consumer password manager so Chrome's breach modal doesn't swallow
# clicks after the demo password is entered.
```

The rationale is correct (per §A-ENV-2). The audit would surface this as **Low / Ok** — verifies against the GAPS file; no drift. But if the gap
inventory later marks §A-ENV-2 as obsolete (Google removed leak detection, say), this comment would become **Maybe** and need a fresh evaluation.
