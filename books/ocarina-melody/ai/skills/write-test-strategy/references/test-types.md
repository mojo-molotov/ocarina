# §3 (test types)

For business-logic-vulnerability / gap tests, include the **implementation rule** the project uses — typically a dedicated assertion helper with a
fixed timeout independent of `--wait-timeout`, so a gap fail is visibly distinct from a generic timeout. Document the helper's name and the timeout
constant. Without that detail, a reviewer can't tell a gap-test fail from a transient timeout.

Name the exception of the gap tests too: the project's `KnownGapError` and its subclasses. `PageVerificationError` is not enough when it is in
`transient_errors`, because the gap test is then retried. If the suite does that today, flag it.
