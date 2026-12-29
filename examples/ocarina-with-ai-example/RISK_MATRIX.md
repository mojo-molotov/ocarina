# CURA — Product risk matrix

**Date:** 2026-12-29. **Status:** confirmed by the project's owner. The impact order is theirs; the likelihood order and the line between high
and low were proposed by Claude.

What could go wrong for a clinic that really used CURA, and how hard to test each case. Made with the `assess-product-risks` skill of the
[Melody](https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-melody) (PRISMA method, ranking mode). Impact and likelihood are never multiplied.

```mermaid
quadrantChart
    title Product risks
    x-axis Low impact --> High impact
    y-axis Low likelihood --> High likelihood
    quadrant-1 Q1
    quadrant-2 Q3
    quadrant-3 Q4
    quadrant-4 Q2
    "RI-01": [0.96, 0.62]
    "RI-02": [0.88, 0.54]
    "RI-06": [0.54, 0.88]
    "RI-03": [0.79, 0.31]
    "RI-04": [0.71, 0.44]
    "RI-05": [0.62, 0.06]
    "RI-09": [0.19, 0.96]
    "RI-07": [0.44, 0.79]
    "RI-10": [0.06, 0.71]
    "RI-08": [0.31, 0.19]
```

## Risks, first priority first

| Priority | Risk                                                                                                                    | Quadrant                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 1        | `RI-01` Passwords can be tried without any limit: someone gets into a patient's account                                 | Q1: High impact, high likelihood |
| 2        | `RI-02` After logout, the Back button shows the history again: the next person at the computer reads medical data       | Q1: High impact, high likelihood |
| 3        | `RI-06` A booking in the past, or with no date, is accepted: the patient believes in an appointment that does not exist | Q1: High impact, high likelihood |
| 4        | `RI-03` Nobody can log in: the whole service stops                                                                      | Q2: High impact, low likelihood  |
| 5        | `RI-04` Another website can book on behalf of a logged-in patient: false appointments, without the patient knowing      | Q2: High impact, low likelihood  |
| 6        | `RI-05` The confirmation shows the wrong clinic or date: the patient goes to the wrong place                            | Q2: High impact, low likelihood  |
| 7        | `RI-09` The history is not in date order: the patient misreads the next appointment                                     | Q3: Low impact, high likelihood  |
| 8        | `RI-07` The same appointment can be booked twice: a slot is lost for someone else                                       | Q3: Low impact, high likelihood  |
| 9        | `RI-10` Two distant clinics can be booked for the same day: one appointment is missed                                   | Q3: Low impact, high likelihood  |
| 10       | `RI-08` A confirmed booking is missing from the history: the patient forgets it, or books again                         | Q4: Low impact, low likelihood   |

## Where the two orders come from

- **Impact**: one person ordered the ten risks, from the most to the least serious. A second opinion would make it stronger.
- **Likelihood**: from the evidence in `IDENTIFIED_GAPS.md` and the runs of 29 December 2026, not from an impression.
- **The line between high and low**: after the sixth risk of each order (60%), so the first six count as high. At 50%, the exposure after logout would be
  called unlikely, although Chrome shows it in every run.

| Risk    | Evidence for the likelihood                                                                                    |
| ------- | -------------------------------------------------------------------------------------------------------------- |
| `RI-09` | Red in every run, on both browsers. Two bookings are enough                                                    |
| `RI-06` | Yesterday's date is accepted in every run. The empty date is known from the source                             |
| `RI-07` | Red in every run, on both browsers                                                                             |
| `RI-10` | Red in every run, on both browsers                                                                             |
| `RI-01` | The source has no limit (G-SEC-3), but it takes an attacker                                                    |
| `RI-02` | Red in every run on Chrome only, and it takes a shared computer                                                |
| `RI-04` | The form has no token (G-SEC-1). It takes an attacker, and the browser's cookie rules may stop it: not checked |
| `RI-03` | Never seen. The server is slow to wake up                                                                      |
| `RI-08` | Never seen. Under load, a booking can be dropped, but then it is not confirmed either (A-ENV-1)                |
| `RI-05` | Never seen                                                                                                     |

## Test approach

| Quadrant                            | Risk    | What the suite has                                                                                      | What is missing                                                             |
| ----------------------------------- | ------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Q1**, high impact and likelihood  | `RI-01` | Nothing, on purpose: trying passwords in a loop is an attack                                            | A security audit, outside this suite                                        |
|                                     | `RI-02` | Three tests after logout, on both browsers                                                              | The profile and the appointment form: only the history is checked with Back |
|                                     | `RI-06` | Yesterday's date, the empty date in the form                                                            | A date far in the past, today's date                                        |
| **Q2**, high impact, low likelihood | `RI-03` | The smoke gate: if the login fails, nothing else runs                                                   | Nothing                                                                     |
|                                     | `RI-04` | Nothing, on purpose: a forged request is an attack. Documented from the form                            | A security audit, outside this suite                                        |
|                                     | `RI-05` | Clinic, program, date and comment on the confirmation, for three bookings. A wrong value is not retried | Nothing                                                                     |
| **Q3**, low impact, high likelihood | `RI-09` | One known-gap test                                                                                      | Nothing before CURA is fixed                                                |
|                                     | `RI-07` | One known-gap test                                                                                      | Nothing before CURA is fixed                                                |
|                                     | `RI-10` | One known-gap test                                                                                      | Nothing before CURA is fixed                                                |
| **Q4**, low impact and likelihood   | `RI-08` | The booking journey, and five bookings in a row                                                         | Nothing: the first to cut if time is short                                  |

Each test has the identifier of its risk as a tag: `--tag smoke RI-06` runs the tests of `RI-06`, after the login.

A missing test above is a proposal. Its test data needs an approval first.

## When to do it again

A new feature, a fixed gap, a red test outside the known ones, or a second person who can order the risks.
