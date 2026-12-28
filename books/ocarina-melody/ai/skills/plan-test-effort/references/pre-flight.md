# Pre-flight

Confirm the inputs:

- The FRD (or whichever artifact the project uses — `CLAUDE.md` enumerates the names). If absent, **stop** and walk `assess-ecosystem` first; without
  a spec, this skill has nothing to grade.
- The deployed SUT, browsable. If only source is available, note it as a limitation; criticality grading needs to see the actual user experience.
- Any existing gap inventory. Pre-existing gaps inform §3 (defect history is the lowest-effort risk signal available on day one).
- The current `tests/scenarios/**` tree, if any. Used as the `current coverage` column in §3.
