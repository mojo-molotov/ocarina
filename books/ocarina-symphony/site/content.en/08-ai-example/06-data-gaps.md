---
title: "08.06 — Data gaps (G-DATA-1, G-DATA-2)"
description: "The two CURA data-integrity gaps, including the missing server-side validation of the visit date, documented by ocarina-with-ai-example."
weight: 6
date: 2026-05-20
series: ["ai-example"]
series_order: 6
---

# 08.06&nbsp;—&nbsp;Data gaps (G-DATA-1, G-DATA-2)

> Two major gaps on data integrity.

## G-DATA-1&nbsp;—&nbsp;No server-side validation of `visit_date`

### Source

```php
// appointment.php
array_diff_key($_POST, array(
    "facility" => "",
    "hospital_readmission" => "",
    "programs" => "",
    "visit_date" => "",
    "comment" => ""
))
```

This checks for key presence only. It **never** validates the value of `visit_date`.

### Symptom

1. **Empty visit_date**: from this code, an empty date would go through too. Only the HTML5 `required` attribute prevents it, in the browser.
2. **Past visit_date**: if you send a backdated booking → booking accepted.
3. The booking is added to history as-is.

### Related tests

| Test                                       | Method                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| `Appointment - Past date booking accepted` | Send a booking request for yesterday → expects rejection by the system (FAIL) |

This test **fails intentionally**: it documents the gap.

The empty date has no test. A user cannot send it, and this suite doesn't modify the page to get there.

### "_Past date booking_"

```python
# src/tests/scenarios/appointment/past_date_booking.py
"""Past-date booking accepted — no temporal validation (§9.7 gap).

Flow:
  open appointment form → fill (facility, program, comment, date = yesterday) → submit
  → verify NOT confirmed
  (intentional FAIL — CURA accepts past dates, §9.7 gap)

A healthcare scheduling system must not accept bookings for dates that have
already passed. CURA performs no temporal validation: yesterday's date is
accepted and a confirmation is returned. The test asserts rejection and fails
when the confirmation appears.

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

def _scenario_past_date_booking(driver: WebDriver, logger: ILogger) -> TestChain:
    ...
    chain = (
        drive_page(
            act(on_appointment, open_appointment_page)...,
            act(
                on_appointment,
                fill_appointment(
                    facility=HONGKONG,
                    program=MEDICARE,
                    visit_date=in_days(-1),
                    comment="Past date booking test: yesterday",
                ),
            )...,
            act(on_appointment, submit_appointment)...,
        ),
        drive_page(
            act(
                on_confirmation,
                verify_booking_rejected(
                    gap=PastDateBookingAcceptedError,
                    message="CURA confirmed a booking for yesterday",
                ),
            )
            .failure(log_error("Past-date booking accepted — no temporal validation"))
            .success(log_and_screenshot("Past-date booking correctly rejected")),
        ),
    )

    return chain
```

The scenario describes what CURA **should** do: refuse. As long as it accepts, `verify_booking_rejected` raises `PastDateBookingAcceptedError`, and the test fails.

### `verify_rejected`

```python
# src/pages/confirmation.py
def verify_rejected(
    self, *, gap: type[KnownGapError], message: str
) -> ConfirmationPage:
    try:
        WebDriverWait(self._driver, _REJECTION_WINDOW).until(
            ec.url_contains(APPOINTMENT_PHP_URL)
        )
    except TimeoutException:
        return self
    raise gap(message)
```

1. **We wait for the confirmation page, hoping not to see it.** If it shows up, the defect is proven. If the time runs out without it, CURA refused, and the test passes.
2. **`_REJECTION_WINDOW`**: fixed, at 10 seconds, independent of `--wait-timeout`.
3. **`gap`**: an exception named after the defect. They all inherit from `KnownGapError`, which is never in the `transient_errors`: the test fails once, without a retry.

## G-DATA-2&nbsp;—&nbsp;No uniqueness constraint or conflict check

### Source

```php
// appointment.php
array_push($_SESSION['history'], $_POST);
```

Unconditional `array_push`. No checks:

1. No "does this user already have an appointment on this date?" check.
2. No "are these two appointments geographically compatible?" check (Hongkong + Tokyo, same day).

### Symptoms

- **Duplicate**: two identical bookings → both are accepted and appear in history.
- **Overlap**: two bookings on the same day at very distant locations (Hongkong + Tokyo) → both are accepted.

### Related tests

| Test                                      | Method                                          | FAIL?               |
| ----------------------------------------- | ----------------------------------------------- | ------------------- |
| `Appointments - Duplicate booking`        | Book A, then book A again                       | FAIL (CURA accepts) |
| `Appointments - Overlapping appointments` | Book Hongkong/2025-05-18, book Tokyo/2025-05-18 | FAIL (CURA accepts) |

For these tests, we _reuse_ the G-DATA-1 pattern:

1. Book a first appointment (accepted).
2. Book a second nonsensical one (should be rejected).
3. `verify_booking_rejected` on the second.

If the second booking is accepted too → fail (gap confirmed).

All these gap tests wait ten seconds at most, whatever the command line says. If someone raises `--wait-timeout` to 30 to stabilize another test, a booking that is properly refused won't cost a thirty-second wait.

`CURA_TEST_STRATEGY.md`:

> Its window is fixed (10 s, `_REJECTION_WINDOW`) and is intentionally **independent of `--wait-timeout`**: raising the global wait for driver stability must not lengthen every gap test.

## `saturation_booking`

> Example: `saturation_booking.py`&nbsp;—&nbsp;5 consecutive bookings on different dates in one session, all accepted; documents the absence of a rate limit.

Exploratory, not a gap test. It **passes**&nbsp;—&nbsp;documents that CURA accepts 5 rapid bookings. If CURA ever adds a rate-limit that rejects the 5th, this test breaks → revise it to reflect the new reality.

## Pedagogy

| Concept                                                                      | Test                                |
| ---------------------------------------------------------------------------- | ----------------------------------- |
| How to express a gap test                                                    | `past_date_booking.py`              |
| How to handle an independent timeout                                         | `_REJECTION_WINDOW`                 |
| How to distinguish a "_failing SUT_" exception from an "_expected behavior_" | `KnownGapError` vs `TransientError` |
| How to document observed behavior without a gap assertion                    | `saturation_booking.py`             |
