# Surface the comprehension report

```markdown
# SUT-constraint comprehension — `<SUT>` (<date>)

## Constraints identified

### `<constraint name>` (shape §<n>)

- **What**: <one-sentence description>.
- **Enforced by**: <SUT location | hosting tier | inferred>.
- **Specified**: <FRD §X | public doc URL | not documented>.
- **Current parallelism load vs threshold**: <within | near | over | unknown>.
- **Currently masquerading as**: <`§A-ENV-1` | nothing | unknown>.
- **Anomaly question** (if unspecified): _"Is this constraint intentional, or is the SUT silently capping behaviour?"_
- **Mitigation proposal** (if over envelope):
  - Primitive: <distributed counter | lock | reservation | token bucket | empirical wait>.
  - Backing store: <user-confirmed infra, e.g. Redis>.
  - Lifecycle: acquire `<when>` / release `<when>` / timeout `<duration>` / reset `<boundary>`.
  - Failure mode: <skip | fail-loud | run unsafely with warning>.
  - Horizontal-scaling check: <explicit confirmation: works at 1 / 3 / N processes>.

## Constraints suspected but unconfirmed

- `<name>`: <hypothesis>. Verify via `empiricism` / `assess-ecosystem` before mitigating.

## Currently safe — within envelope, documented for awareness

- `<name>`: <current load / threshold / margin>.

## Anti-patterns to avoid

- In-process counter / lock / queue for any SUT-shared constraint — breaks the moment Ocarina scales horizontally.
- Worker-local in-memory cache reached for without first answering both gates (_"is there shared scarcity?"_ and _"if not, are keys unique and
  generation thread-safe enough?"_) — works today, fails silently when the SUT or the parallelism crosses an unchecked threshold.
- Hard-coded `sleep()` waits for eventual-consistency lag — doesn't scale, brittle to environment.
- "Solve at the test level" hacks that paper over an unspecified SUT bound rather than first asking whether the bound is intentional.

## Cross-references

- Related skills: `analyse-flakiness` (test-body retry classification), `analyse-fixture-flakiness` (boundary instrumentation),
  `business-logic-vulnerability-ideation` (saturation as deliberate attack), `assess-ecosystem` (third-party constraints from docs),
  `introduce-pom-retries` (POM-retry candidates that turn out to be SUT bounds belong here, not in a retry layer).
- `the gap inventory (environmental section)` — current environment artifacts (some may be SUT-constraint symptoms in disguise).
- `using-ocarina-with-ai` → _"Distributed when scarcity is shared"_ — the one-line summary of this skill's discipline.

## Recommended next motions

- For each anomaly question: `empiricism` to verify, then `update-frd-and-tests` to specify (if confirmed) or the gap inventory to file (if it's a SUT
  defect).
- For each mitigation proposal: design discussion with the team — distributed infra is a project-shape decision, not a unilateral one. Author the
  coordination layer as a separate PR with the constraint comprehension cited.
- For each currently-safe constraint: revisit when the test fleet's parallelism grows.

## Verdict

<one-line: N constraints over envelope (mitigation needed), K within envelope, J anomaly questions for the team, nothing material>.
```

Print the report.
