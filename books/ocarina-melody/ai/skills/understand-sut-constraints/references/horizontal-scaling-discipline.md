# The horizontal-scaling discipline

First gate, before any mitigation question: **does the fleet share scarcity on this constraint?** If two workers cannot interfere — because the SUT
imposes no bound the test traversal touches, because each worker owns disjoint data, because the resource is effectively unbounded for the use case
walked — then the constraint isn't a coordination problem and a worker-local in-memory cache is acceptable. In that case, only the cache-correctness
sub-gate applies:

- **Are the cache keys uniquely generated?** Two workers landing on the same key by accident is a collision waiting to happen — even without a SUT
  bound. Process IDs, run IDs, worker IDs, deterministic-per-test seeds — pick one that the project actually carries; don't invent.
- **Is the key-generation mechanism thread-safe for the concurrency the cache will see?** Within a single process, this is GIL-friendly Python code,
  `threading.Lock`, `itertools.count()` (atomic), or similar. Across workers on the same machine, file locks. Across machines, you're already in
  distributed-primitive territory — which means the first gate's verdict was wrong and you need to re-walk it.

When the fleet _does_ share scarcity — a session cap, a slot pool, a per-tenant rate limit, a write quota — the mitigation question opens. For every
mitigation, ask:

- **Does this state live in one Ocarina process?** If yes — wrong. Today the test fleet is one process with `--workers 3`; tomorrow it's three
  processes on three runners. In-process counters / locks / queues evaporate the moment the second process spins up.
- **Does this state live in a distributed primitive?** Redis is the canonical example; the project's memory may name others (verify before
  recommending). Distributed locks (Redlock or equivalent), distributed counters, distributed reservation systems.
- **Does the primitive itself have a lifecycle?** Locks must time out so a crashed worker doesn't hold them forever. Counters must reset on a known
  boundary (start of run, end of day).
- **Does the primitive add a new flake surface?** A Redis outage means the entire test fleet stalls. Surface that as a known cost and document the
  fallback.
- **Is the primitive part of the test infrastructure, not the SUT?** The SUT is unchanged. The coordination layer lives next to the test runner.
