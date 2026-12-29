# Classify the root cause — five buckets

Every root cause lands in exactly one:

| Bucket                      | Means                                                | Lands in                                                  |
| --------------------------- | ---------------------------------------------------- | --------------------------------------------------------- |
| **Real user-facing defect** | a real person hits this through the browser          | gap inventory + FRD known-bugs; the test stays red        |
| **Browser / driver defect** | genuine browser or driver interaction bug            | gap inventory; the test is kept and documented            |
| **Test scaffolding**        | only the synthetic automation path is affected       | fix the test / POM (on all browsers)                      |
| **Environment**             | deployment drift, cold start, data state, network    | `question-state`; fix the environment; no code change     |
| **Flake**                   | proved intermittent after all → not this skill's job | hand off to `diagnose-flake-root-cause`; this skill stops |
