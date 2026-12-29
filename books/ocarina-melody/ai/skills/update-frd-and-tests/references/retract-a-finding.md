# Retract a finding that was wrong

All five steps in **one** commit. A half-retracted finding is worse than a wrong one: the documents contradict each other.

1. **Gap inventory**: strike the title through and add `**RETRACTED**`. Below it, write the date, what was wrong and what proved it. Keep the original
   text in a `<details>` block, so that nobody finds the same false defect again.
2. **FRD**: search for the gap's id and for every claim drawn from it. Correct them, and the summary of the known gaps.
3. **Strategy document**: regenerate the affected sections with `write-test-strategy`. Never add a block under the old one.
4. **Reports already committed**: put a warning at the first line of the file. A note in the PR is not enough, nobody reads it from the file.

   ```markdown
   > [!WARNING] **Partly superseded (YYYY-MM-DD):** `<gap id>` was retracted, because <reason>. The gap inventory is the reference.
   ```

5. **Tests**: remove the false gap test, or turn it into a passing guard if the behaviour is worth protecting. Then delete the page methods,
   connectors and constants that only it used.

Check the result with `scripts/suite_gardener.py` of the `audit-ai-setup` skill: it finds the references to a retracted gap.
