# Review pass

Before surfacing to the user, walk every cross-reference:

- Every `name="…"` in a §5 row exists verbatim in a `create_selenium_test(name="...")` call (including the dataset-expanded names).
- The order of features in §5 matches the order of campaigns in §6.
- Every node in §6 matches what the cycle / campaign / suite factories actually wire (smoke gate, campaigns, suites, leaf tests).
- Every gap row in §8 has a corresponding failing test (or is flagged otherwise).
- Every FRD reference exists in the FRD.
- The `mode=` documented in §6 matches the cycle constructor (or is absent if the default is used).
- The dispatchers in §4 match the POMs (`_<verb>_dispatchers.keys()` from `__init__`).
- Every fragment cited in §5 exists in `tests/scenarios/_fragments/`.
- The transient-error categories in §7 match the exception tuple in the project's `transient_errors` constant.
- §7 says what is **never** retried: known gaps and wrong results. Check it in the page objects, not in the constant alone.
- Every cause given in §7 says the same as its entry in the gap inventory: the same symptom, the same error. Reread the entry; do not deduce it.

A cross-reference miss is the failure mode of this skill — it produces a doc that _looks_ authoritative and isn't. Catch it here, before the user
reads it.
