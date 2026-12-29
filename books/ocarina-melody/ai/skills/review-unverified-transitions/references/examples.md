# Examples

### Violation (would surface as **Violation**)

```python
# scenario excerpt — logout drive_page has no verify, next dp moves on
drive_page(
    act(on_sidebar, logout_session)
    .failure(log_error("Failed to logout"))
    .success(log_and_screenshot("Logged out")),
),
drive_page(
    act(on_history, open_history_page)
    ...
)
```

`logout_session` lands on the homepage. The next `drive_page` doesn't `verify_homepage` — it jumps straight to opening history. If logout silently
failed (or landed somewhere unexpected), the open-history step would either succeed (because we're still logged in!) or fail with a confusing timeout.
The report would propose either:

```python
drive_page(
    act(on_sidebar, logout_session).failure(...).success(...),
    act(on_home, verify_homepage).failure(...).success(...),  # added
),
```

or a dedicated `drive_page(act(on_home, verify_homepage))` between the two.

### Ok (do **not** surface)

```python
drive_page(
    act(on_history, open_history_page).failure(...).success(...),
    act(on_history, verify_history_page).failure(...).success(...),  # ← verify in same dp
),
```

Same `drive_page` opens and verifies. Correct shape.

### Ok across two drive_pages (do **not** surface)

```python
drive_page(
    act(on_sidebar, navigate_to_login_via_sidebar).failure(...).success(...),
    act(on_login, verify_login_page).failure(...).success(...),  # ← verify in same dp
),
```

The sidebar-component drive_page chains the verify in the same block — covered.

### Maybe (would surface as **Maybe**)

```python
drive_page(
    act(on_appointment, submit_appointment).failure(...).success(...),
),
drive_page(
    # Skips verifying confirmation directly; opens history and verifies the
    # booking landed there. The booking-confirmed page was never asserted.
    act(on_history, open_history_page).failure(...).success(...),
    act(on_history, verify_booking_in_history(...))
    ...
)
```

`submit_appointment` lands on confirmation; the next dp verifies the _downstream effect_ in history rather than the immediate destination. The proof
is arguably stronger (the booking really persisted) but the immediate transition isn't asserted, so a regression where the form silently no-ops would
still surface — just one step later. Report it as a judgment call.
