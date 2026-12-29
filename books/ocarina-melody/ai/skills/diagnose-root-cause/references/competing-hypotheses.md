# Competing hypotheses

When more than one cause is possible, do not defend the first one. Write them all, then try to eliminate them.

## Where to look

| Kind                | Examples                                         |
| ------------------- | ------------------------------------------------ |
| Logic error         | A wrong condition, a missing case                |
| Data issue          | An unexpected value, a dataset out of date       |
| State problem       | A race, a cache, shared state                    |
| Integration failure | A changed contract, a third-party service        |
| Resource issue      | An exhausted pool, a leak, a saturated processor |
| Environment         | A dependency, a driver, the OS, the timezone     |

These kinds help to **find** candidates. The verdict still goes into the skill's own five buckets.

## How strong the evidence is

Cite a `file:line`, a line of the log or the output of a probe.

| Strength                  | What it is                                                                     |
| ------------------------- | ------------------------------------------------------------------------------ |
| **Direct**: strong        | The code or the running state shows the mechanism                              |
| **Correlational**: medium | The failures changed after a commit, a browser, a number of workers            |
| **Testimonial**: weak     | A comment, an earlier diagnosis, "it worked on my machine". Never enough alone |
| **Absence**: variable     | A guard, a wait or a header that is not there                                  |

## Decide

For each hypothesis, write what supports it **and** what contradicts it. One direct contradiction weighs more than several weak supports.

| Verdict      | When                                                            |
| ------------ | --------------------------------------------------------------- |
| Confirmed    | Several direct pieces of evidence, no contradiction (above 80%) |
| Plausible    | Good support, something is missing (50 to 80%)                  |
| Falsified    | Direct evidence contradicts it                                  |
| Inconclusive | Not enough evidence. Say which check would decide               |

The percentages are a judgement, not a measure. Never report "plausible" as "confirmed".
