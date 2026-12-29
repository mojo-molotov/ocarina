# When to run this skill

- Before scaling up parallelism in CI (more workers, more runners).
- After a `review-suite-stability` audit surfaces flakes that scale with parallelism (the more you parallelise, the more you flake) — that's the
  signature of an SUT-side constraint.
- When introducing a new feature that touches a shared resource (a singleton config, an OTP, a quota'd endpoint).
- When considering moving to a CI matrix with multiple runners — the in-process assumptions of the current `--workers` model break.
- Onboarding — a constraint map is part of the mental model.
