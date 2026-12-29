# Cross-check with run history

For each candidate, look at recent run reports (`pick-reports`) / logs (`pick-logs`):

- How often did the POM operation fail intermittently?
- Did the test-life budget catch it (i.e., the _whole test_ re-ran successfully)?
- Is the test currently classified as `Pass everywhere` in the test-strategy doc, or already flagged as flaky?

If the test-life budget is consistently absorbing the flake, POM-level retries may be unnecessary — the existing layer is doing its job. Surface the
question.
