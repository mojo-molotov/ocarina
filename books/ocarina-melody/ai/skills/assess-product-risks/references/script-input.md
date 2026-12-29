# Input of the script

`python scripts/prisma.py --input risks.json --format markdown` (or `json`). Exit code 2 means that the input is wrong; the message says where.

## Ranking (`ultra-light-rank`)

```json
{
  "mode": "ultra-light-rank",
  "cutoff": 0.5,
  "items": [{ "id": "RI-01", "name": "Booking is lost after payment: the clinic loses the patient" }],
  "impact_rank": ["RI-01"],
  "likelihood_rank": ["RI-01"]
}
```

Both lists hold every item once, highest first.

## Direct placement (`ultra-light-quadrant`)

`"placements": [{ "stakeholder": "PO", "item": "RI-01", "quadrant": "Q1", "rationale": "…" }]`. The majority wins; every divergence is listed.

## Full (`full`)

```json
{
  "mode": "full",
  "scale": [0, 1, 3, 5, 9],
  "items": [{ "id": "RI-01", "name": "…" }],
  "factors": [
    { "id": "business_importance", "axis": "impact", "weight": 3 },
    { "id": "complexity", "axis": "likelihood", "weight": 1 }
  ],
  "assignments": { "PO": ["business_importance"], "Architect": ["complexity"] },
  "scores": [{ "stakeholder": "PO", "item": "RI-01", "factor": "business_importance", "score": 9, "assumption": "…" }]
}
```

The scores can stay in a sheet: `--scores scores.csv`, with the columns `stakeholder,item,factor,score,assumption`.

Options: `consensus_threshold` (gap between two people that needs a discussion), `cluster_share` (0.75), `circle_radius` (0.18 of the matrix).

## What the script reports

| Kind                 | Meaning                                            |
| -------------------- | -------------------------------------------------- |
| `NOT_PLACED`         | A factor has no score, or no majority              |
| `BLANK_SCORE`        | Someone left an item blank                         |
| `UNRESOLVED`         | People disagree widely                             |
| `CENTER_ZONE`        | Too close to the centre to be sure of the quadrant |
| `CLUSTERED`          | Someone gave nearly the same score everywhere      |
| `MISSING_ASSUMPTION` | An extreme score or a placement without a reason   |
| `SINGLE_VOICE`       | Fewer than two people scored a factor              |

`"escalations": [{ "kind": "missing-risk", "text": "…" }]` adds what people raise themselves: `missing-risk`, `disputed-weight`, `disputed-factor`.
