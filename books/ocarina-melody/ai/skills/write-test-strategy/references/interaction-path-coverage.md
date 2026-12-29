# §4 (interaction path coverage), only if dispatchers exist

Grep:

```bash
rg -nP '_\w+_dispatchers\s*:\s*dict\[' src/pages
# For each match, the keys of the dict are the path names — extract them
rg -nA 20 '_\w+_dispatchers\s*:\s*dict\[' src/pages
```

If none: omit §4 entirely.

If present: one row per `(POM, method, paths)`. The path names come from the dict keys; render as a `/`-separated list. Schema:

| POM     | Method     | Paths                   |
| ------- | ---------- | ----------------------- |
| `<POM>` | `<verb>()` | `<path>` / `<path>` / … |

For each POM whose dispatcher set is smaller than the obvious enumeration would suggest (e.g., missing an Enter-on-input path), document _why_ —
typically because a widget on that input intercepts the interaction, with a dedicated test asserting the interception. Cite the test name; otherwise
the row reads as a coverage gap.

This section exists to forestall the misreading _"randomness in interaction = non-determinism in assertions"_. Add the explicit reassurance: _"the
outcome asserted is always deterministic; only the interaction path varies."_ Note the `--workers N` amplification: with N workers, each test runs N
times in the cycle and likely picks a different dispatcher per run.
