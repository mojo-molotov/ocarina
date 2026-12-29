# The criticality scale (§2)

| Grade        | Discriminating question                                                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Critical** | Failure makes the SUT unusable for its primary purpose, or causes irrecoverable user data loss, or breaks a hard regulatory boundary.  |
| **Major**    | Failure significantly degrades a primary user journey but the SUT remains usable (workaround exists, or a secondary path still works). |
| **Minor**    | Failure causes inconvenience or cosmetic divergence; primary journeys unaffected.                                                      |

The hard part is honesty: most requirements are not critical. A flat "everything is critical" grading is a sign the rater is hedging, not analysing.
If §2 has more than ~30% critical rows, the discriminator has slipped — re-read the question and re-grade. The whole point of the scale is to make the
top of the list short.

**Category-prior trap.** Don't grade by what "an app of this kind ought to protect": grade by what _this_ SUT actually does. A healthcare-shaped demo
with no payment surface has no payment-related rows in §2 at all — not even as "critical, untested" — because the surface doesn't exist. Same filter
as `write-test-strategy`: absence from the SUT means absence from this doc.
