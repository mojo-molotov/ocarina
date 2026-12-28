# Surface the report

```markdown
# Hierarchy-naming audit — `<cycle>` (<date>)

## Map
```

<rendered cycle → campaign → suite tree, with same-name pairs highlighted>

```

## Findings

### Exact / near-match

| Parent (Campaign)     | Child (Suite)         | Flavour    | Other siblings under parent              | Suggested rename                              |
| --------------------- | --------------------- | ---------- | ---------------------------------------- | --------------------------------------------- |
| `Authentication`      | `Authentication`      | exact      | (none — single-segment)                  | `Happy paths` / `Baseline`                    |
| `History`             | `History tests`       | near-match | `History — failure modes`                | `Happy paths` (matches the sibling pair)      |

### Semantic mirror (lower confidence — needs judgement)

| Parent (Campaign)     | Child (Suite)         | Why mirrored                              | Suggested rename or note                |
| --------------------- | --------------------- | ----------------------------------------- | --------------------------------------- |
| `Authentication`      | `Login & logout`      | Synonym pair; no second axis vs siblings  | Consider `Happy paths` if that's the actual segment scope. |

### Code/doc drift

- `<campaign>/<suite>` — code says `name="<old>"`, strategy doc §6 paraphrases as `<new>`. The strategy doc is closer to right; the code is the laggard.

## Verdict

<one-line: N exact/near-match, K semantic mirrors, J drift; whether the cycle's tree is overall legible or whether more than one rename is overdue>.
```

Print the report. **Do not rename.**
