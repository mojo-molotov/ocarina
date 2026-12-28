# Report

Use this exact template:

```markdown
# Comment-drift audit — <target>

## Layer 1 — POMs

### High

- <path>:<line> — `<comment text>` — contradicted by <evidence>.
  - Likely cause: <one-line>
  - Recommendation: <update the comment / update the code / re-verify with a probe>

### Maybe

- <path>:<line> — <same shape>

## Layer 2 — scenarios (inline + datasets)

### High / Maybe

- <same shape>

## Layer 3 — scenario top docstrings

### High — mechanical mismatch

- <path>:1 — `Flow:` chain has <N> arrows; the actual `drive_page` sequence has <M>. Drift:
```

docstring: open appointment form → fill → submit → verify confirmation actual: open appointment form → fill → submit → verify confirmation → open
history → verify history card

```

- <path>:1 — `Pre-fragments: (none)` in docstring; `pre_test_scenarios_fragments=[login_as_demo_user]` in code.

### Maybe — wording drift

- <path>:1 — <…>

## Summary

- High: N | Maybe: N | Low: N
- Verdict: <…>
```

Print the report; do not write it to a file unless the user asks. **Do not silently rewrite any comment.** A stale comment can signal a stale test;
let the user decide which side to fix.
