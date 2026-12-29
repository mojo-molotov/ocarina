# Audit tree

```mermaid
flowchart TD
    GOAL["Is the SUT's access model itself appropriate?"]
    L1["Resource granularity"]
    L2["Role fit"]
    L3["Least privilege"]
    GOAL --> L1 & L2 & L3
    L1 --> Q1["Open question: should this be per-user, not global?"]
    L2 --> Q2["Open question: does the role grant more than the job needs?"]
    L3 --> Q3["Open question: a default-allow where default-deny belongs?"]
```

Leaves are clarification questions, not defects — the audit asks; the team answers.
