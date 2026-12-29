# The mechanism

The experiment:

1. **Temporarily widen** the classifier so _every_ exception is transient (or at least: every exception currently not transient).
2. **Run the suite** (or a subset) at its normal `lifes_per_test` count, across **multiple replays** (default 3) and **both browsers** when relevant.
3. **Collect** the per-test outcome: did it pass within its lives? On which life? Or did it exhaust all lives?
4. **Classify the deaths**:
   - **Chronic death** — exhausted all lives on multiple replays → real flake or real defect.
   - **Recovered late** — passed on life N>1 → the original classification was too narrow; the exception is genuinely transient.
   - **Recovered always on life 1** — irrelevant noise; the widening didn't matter for this test.
5. **Surface the findings.** The user picks what to re-classify, what to file as a flake / defect, what to leave alone.
6. **Restore** the original classifier. The widening is never committed.
