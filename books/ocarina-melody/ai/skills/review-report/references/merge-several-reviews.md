# Merge the results of several reviews

For several `review-*` skills on the same PR or suite.

## Merge

1. Same place, same problem: one finding, with the most detailed description, and the names of all the reviews.
2. Same place, different problems: keep both, marked `co-located`.
3. Same problem, different places: keep them apart, linked to each other.
4. Different severities: keep the **higher** one.
5. Different recommendations: give both, each with its review.

## Severity

| Severity | Meaning                                                                  |
| -------- | ------------------------------------------------------------------------ |
| Critical | Lost data, a security breach, a complete failure, certain or very likely |
| High     | A broken flow, a missing validation                                      |
| Medium   | A partial impact with a workaround, a missing edge case                  |
| Low      | Style or naming, no effect on what the suite does                        |

## Result

The findings from critical to low, then one table: a row for each review, a column for each severity. Say which reviews did not run.
