# Build the causal chain

Walk symptom → cause by asking "why" until you reach something actionable (a defect to file, a test to fix, an environment to repair). Render the
chain as a **Mermaid** diagram in the report the skill surfaces — a causal graph is clearer than prose for a multi-link chain, and it makes a _wrong_
link visible:

```mermaid
flowchart TD
    S["Symptom: TimeoutException on act(submit), Chrome only"]
    W1["Why? The submit-button click had no effect"]
    W2["Why? A password-breach modal intercepted the click"]
    W3["Why? The Chrome profile has the password manager on"]
    RC["Root cause: driver built without the clean-profile prefs"]
    BUCKET(["Bucket: test scaffolding"])
    S --> W1 --> W2 --> W3 --> RC --> BUCKET
    H1["Refuted: 'jQuery dispatch race'"]:::dead
    H1 -. probe 5/5 .-> W2
    classDef dead stroke-dasharray:4 3,fill:#eeeeee,color:#888888;
```

Keep discarded hypotheses on the diagram as dashed nodes, annotated with _why_ they were refuted — the next reader must not re-walk a dead branch. The
diagram belongs in the skill's **surfaced report only** (the Markdown this skill hands you — not Ocarina's `.reports/`): never commit it into the
repo, where it would drift (per `review-comment-drift`).
