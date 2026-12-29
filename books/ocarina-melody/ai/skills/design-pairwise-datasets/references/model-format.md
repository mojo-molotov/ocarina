# Model format and command line

The model is a JSON file. A complete example:

```json
{
  "name": "booking_form",
  "strength": 2,
  "seed_rng": 42,
  "parameters": [
    { "name": "facility", "values": ["TOKYO", "HONGKONG", "SEOUL"], "aliases": { "TOKYO": ["Tokyo Center"] } },
    { "name": "program", "values": ["MEDICARE", "MEDICAID", "NONE"] },
    { "name": "readmission", "values": [true, false] },
    { "name": "visit_date", "values": ["TODAY", "IN_7_DAYS", "IN_30_DAYS"], "negative_values": ["PAST_DATE", "EMPTY_DATE"] }
  ],
  "sub_models": [{ "parameters": ["facility", "program", "readmission"], "strength": 3 }],
  "constraints": [{ "id": "C-01", "expr": "implies(program == 'NONE', readmission == false)", "rationale": "where this rule is written" }],
  "seeds": [{ "facility": "TOKYO", "program": "MEDICARE", "readmission": true, "visit_date": "IN_7_DAYS" }]
}
```

- `strength` is 1, 2 or 3. A `sub_models` entry raises it for some parameters only.
- A constraint uses `and`, `or`, `not`, comparisons, `in (…)`, `implies(a, b)` and `iff(a, b)`. Nothing else: the script parses it and never runs it.
- A constraint names the main value, never an alias.
- A seed is kept as the first rows. A parameter that is absent or `null` in a seed is free.

## Commands

| Need                         | Command                                                           |
| ---------------------------- | ----------------------------------------------------------------- |
| Tables to review             | `python scripts/pairwise.py --input m.ipm.json --format markdown` |
| All the data and the proof   | `… --format json`                                                 |
| A `datasets/<name>.py` draft | `… --format python`                                               |
| A model for Microsoft PICT   | `… --format pict`                                                 |
| Check rows written by hand   | `… --verify-only rows.json`                                       |

`--negative-strength 2` pairs each invalid value with every valid value of the other parameters. `--seed` replaces `seed_rng`.

Exit code 0: the proof holds. 1: it fails, the rows are not usable. 2: the model is wrong; the message says where.
