# Examples

### High (hypothetical, would surface if it existed)

```python
# scenario excerpt — a pass-everywhere "book twice in one session" happy path
drive_page(... submit(...))   # book #1: Tokyo, in_days(30), Medicare
drive_page(verify_booking_confirmed)   # confirmation expected
drive_page(... submit(...))   # book #2: Tokyo, in_days(30), Medicare — SAME triple
drive_page(verify_booking_confirmed)   # confirmation expected — relies on the SUT accepting duplicates
```

Collides with `Appointments - Duplicate booking (same facility, date, program)` (perimeter: same facility/date/programme twice). Post-fix, the SUT
would reject the second booking and `verify_booking_confirmed` would fail.

**Defensive rewrite**: change the second booking to use a different date or facility or programme. Example: `(Tokyo, in_days(30), Medicare)` →
`(Tokyo, in_days(31), Medicare)` — fully outside the duplicate perimeter; happy-path intent preserved.

### Ok (current `book_and_verify_history.py`)

Books one Hongkong/Medicare on `in_days(45)`, verifies in history. Single booking; no second-submit; no past-date; no submission-order assumption.
Outside every perimeter. Test stays green across every gap fix.

### Ok (current `saturation_booking.py`)

Five bookings same facility (Hongkong) on **distinct** dates (`in_days(90 + n)` for n=0..4) with the same programme. Same facility + same programme
but _different dates_ — outside the duplicate perimeter (which is same-facility-AND-same-date-AND-same-programme). Verifies every visit date is in
history by **date match**, not by position — outside the history-order perimeter. Robust.

### Maybe (current `history_ordering.py`)

This test _is_ the history-order gap test; it's not pass-everywhere. Not in scope for this audit. But it would be a good example of an _intentional_
collision were it pass-everywhere.
