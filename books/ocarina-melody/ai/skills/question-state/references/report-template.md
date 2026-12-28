# Report

Use this exact template:

```markdown
# State-questioning audit — <symptom>

## Walked surfaces

| Surface                         | Status                       | Evidence   |
| ------------------------------- | ---------------------------- | ---------- |
| Hosting warm/cold               | <Confirmed / Possible / Not> | <one line> |
| Account/session persistence     | …                            | …          |
| Leftover local artifacts        | …                            | …          |
| Browser profile cleanliness     | …                            | …          |
| `--workers N` rapid POSTs       | …                            | …          |
| Deployed SUT vs source drift    | …                            | …          |
| Driver / browser version skew   | …                            | …          |
| Recently-updated browser/driver | …                            | …          |
| Time-bound contention           | …                            | …          |

## Catalogued artifacts hit

- <gap-inventory entry ID if any matches>

## Conclusion

<one of:>
- **State explains the symptom.** Cause: <surface>. Remedy: <warm the dyno / clean the profile / pin driver versions / retry in a quiet window>. Do **not** edit tests or POMs to "fix" this.
- **State is clean — the symptom is not environmental.** Hand off to: `empiricism` (verify SUT behaviour), `write-a-probe` (capture concrete state), `review-suite-stability` (run replays).
- **Inconclusive — need a probe.** Specify: <which surface to probe deeper, with what>.

## Next step (if any)

- <one concrete next move>
```

Print the report. Do not edit tests, POMs, drivers, or workflow files. The audit's job is to point at the right next move; the user picks.
