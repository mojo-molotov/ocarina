# For each over-envelope constraint, propose a distributed mitigation

For each, sketch (don't implement):

- **Primitive**: distributed counter | distributed lock | distributed reservation | distributed token bucket | empirical-propagation wait.
- **Backing store**: Redis (or whichever the project standardises on — verify with the user; this is infra, not a unilateral pick).
- **Lifecycle**: acquisition / release / timeout / reset boundary.
- **Failure mode**: what happens if the primitive is unavailable; explicit fallback (skip, fail-loud, run unsafely with a warning).
- **Horizontal-scaling check**: confirm the mitigation works at 1 process, 3 processes, N processes — no in-process shortcuts.
