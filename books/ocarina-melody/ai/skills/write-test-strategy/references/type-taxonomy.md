# The type taxonomy (§3)

| Type                                    | Result   | Discriminating question                                                                                    |
| --------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| Happy path                              | PASS     | Nominal flow, valid inputs, authenticated user. Verifies the correct output appears.                       |
| Unhappy path                            | PASS     | Invalid input or out-of-auth action. Test **passes** when the SUT correctly rejects.                       |
| Edge case / boundary                    | PASS     | Limits, surprising behaviour, ambiguous spec. Paired with an FRD note if the result is a gap.              |
| Business logic vulnerability / gap test | **FAIL** | SUT _should_ enforce X but doesn't. Test asserts the missing enforcement; **intentionally fails**.         |
| Exploratory / observed-behaviour        | PASS     | No requirement specified; the test documents what the SUT actually does. Always paired with an FRD update. |
| Permanent security regression           | mixed    | Guards against runtime/browser-version drift (e.g., BFcache, session handling). Never removed or skipped.  |

The discriminator that matters most: **unhappy path** passes when the SUT correctly rejects; **gap test** fails because the SUT _doesn't_ reject. Same
shape ("submit bad input → check rejection"), opposite outcome — and the doc must say which is which.
