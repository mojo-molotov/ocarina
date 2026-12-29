# The risk register (§3)

| Axis           | Low                              | Medium                                                                 | High                                                                                                |
| -------------- | -------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Likelihood** | Defect type is rarely seen here. | Defect type is plausible given the SUT's shape and the team's history. | Defect type has already occurred or is structurally invited (e.g. shared singleton, no validation). |
| **Impact**     | Inconvenience; easily noticed.   | One user journey degraded; recoverable.                                | Multiple journeys broken, data lost, or a critical FRD requirement violated.                        |

Render each row as: `area · likelihood · impact · concern · current coverage`. The `current coverage` column anchors the risk against what the suite
actually exercises today (cross-reference the existing `tests/scenarios/**` if the suite already exists; "none yet" is a legitimate value on a new
project).

The product of likelihood × impact is not a hard ranking yet — that's the deeper pass. At this level, _surface_ the medium-high and high-high cells as
the first candidates for the budget in §4.
