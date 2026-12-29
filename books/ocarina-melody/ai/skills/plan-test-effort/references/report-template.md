# Surface the plan

```markdown
# Test-effort plan — `<SUT>` (first cut, <date>)

## §1 Frame

<one paragraph: naïve baseline; what's missing; what would refine it>

## §2 Requirements & criticality

| Req ID       | Statement              | Grade    | Business-impact rationale  |
| ------------ | ---------------------- | -------- | -------------------------- |
| `<FRD §X.Y>` | <one-line requirement> | Critical | <what breaks for the user> |
| `<FRD §X.Y>` | <one-line requirement> | Major    | <what breaks for the user> |
| `<FRD §X.Y>` | <one-line requirement> | Minor    | <what breaks for the user> |

## §3 Risk register (lightweight)

| Area        | Concern            | Likelihood | Impact | Current coverage         |
| ----------- | ------------------ | ---------- | ------ | ------------------------ |
| `<feature>` | <one-line concern> | High       | High   | `<scenarios>` / none yet |

## §4 First-cut effort allocation

| Area        | Weight | Why                                                       |
| ----------- | ------ | --------------------------------------------------------- |
| `<feature>` | L      | Critical (§2 row Z) + high risk (§3 row Y) → L by default |
| `<feature>` | M      | Major (§2 row …) + medium risk (§3 row …) → M by default  |
| `<feature>` | S      | Minor (§2 row …) + low risk (§3 row …) → S by default     |

## §5 Open questions for the deeper pass

- <missing input + the method that would consume it>
- <missing input + the method that would consume it>

## Verdict

<one-line: N critical reqs, K high-high risks, total weight skew (e.g. "L-heavy, expected for a greenfield"), top three areas to staff first>
```

Print the report. Stop. The user decides what lands.
