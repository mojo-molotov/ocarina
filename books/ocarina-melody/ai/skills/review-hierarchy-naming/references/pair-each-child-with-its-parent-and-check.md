# Pair each child with its parent and check

For every `(parent, child)` pair in the map:

- **Exact match** — flag.
- **Near-match** (case-fold + strip whitespace + strip "tests"/"suite"/"main" + singularise) — flag.
- **Semantic mirror** (synonym or rewording with no discriminator) — flag as a soft candidate, lower confidence.

Cross-reference §6 of the strategy doc. If the strategy doc's tree shows the same flat-named child, the antipattern is already visible to readers; the
rename is overdue. If the strategy doc has _already_ paraphrased the child to a more specific name than the code's `name=` literal, the code is the
laggard — surface as a "code/doc drift" finding.
