# For each flagged pair, propose a rename

What would the suite be _called_ if it had to differ from the parent? Look at the suite's tests:

- If the tests are all happy paths → "Happy paths".
- If they're all failure modes → "Failure modes".
- If they're the baseline scenarios that gate the rest → "Baseline" / "Smoke prerequisites".
- If they're data-driven over an input space → name the input axis ("Login credentials matrix", "Date-boundary matrix").
- If the tests really don't share a discriminator → that's a hint to revisit the suite's _composition_ (split it along a real axis, or reconsider
  whether the campaign should merge with an adjacent one that has more axes). Surface that as a follow-up; don't try to invent a label that hides the
  composition smell.
