# Surface the audit

```markdown
# Compartmentalisation-leak audit — <project-name> (<date>)

## Canonical modules

- `src/constants/urls.py` — URL constants.
- `src/constants/credentials.py` — credential constants.
- `src/constants/transient_errors.py` — retry classification.
- (Missing: `src/constants/messages.py` for UI messages? — surface if leaks suggest the need.)

## Findings

### URL leaks

- `src/<file>.py:<line>` — `"<literal URL>"` inline. Should reference `urls.<NAME>` (or introduce a new constant). Severity: hard.
- ...

### Credential leaks

- ...

### Selector leaks

- ...

### Magic-number leaks

- ...

### Configuration leaks

- ...

### Cross-layer leaks

- ...

### Domain-string leaks

- ...

## Missing canonical modules (recommended)

- `src/constants/messages.py` — UI strings asserted against in tests (`"Login failed!"`, `"No appointment."`, etc.). Currently scattered. Suggested
  shape: one constant per asserted message, named by REQ-id when possible.

## False positives reviewed

- (Optional — items the grep flagged that turned out to be intentional inline. Useful to show the audit walked them.)

## Cross-references

- `CLAUDE.md` → "Use the constant" rule (anchors URL / credential / magic-number findings).
- `CLAUDE.md` → "Datasets are authoring decisions" rule (anchors domain-string / magic-number findings).
- Sister review skills: `review-type-ignore`, `review-comment-drift`, `review-intent-collisions`, `review-dead-code` (pruning unused symbols; a
  literal that "leaks" from a dead module is dead twice over).

## Recommended next motions

- For each hard leak: prepare an edit moving the literal into its canonical module and importing it at the call site. Batch by kind (all URL leaks in
  one PR, all selector leaks in another) so the diff stays focused.
- For each missing-module finding: discuss with the user before creating — adding a module is a project-shape decision.
- For each soft leak: user judgment.

## Verdict

<one-line: N hard leaks, K soft leaks, J missing modules surfaced, nothing material>.
```

Print the audit. Do not edit any file.
