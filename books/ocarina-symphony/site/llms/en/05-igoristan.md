### Key concepts

- **Deliberate chaos**: Igoristan is not a stable demo app. Random errors, flaky loaders, `Math.random()` gates, and fake OTP MFA are features, not bugs — they force the test framework to be resilient.
- **Fake `useAuth`**: the auth flow is entirely client-side, with no real backend: one fixed password, refused one time in ten even when it is right. With the OTP, `tests-workers` generates the code (`/api/otp`) and the form compares it with the input.
- **10 routes** (`random-error` has no page and leads to the error page): each route tests a different aspect of the framework — happy paths, randomness, file upload (sacred upload), Corsicamon API, etc.
- **wireit**: dependency-aware task runner (like Make but for JS), replacing npm scripts. The pipeline is documented in article 05 with a graph.
- **Stack**: SSG (static site generation) via Vike means pages are pre-rendered HTML, no Node.js server at runtime. Deployed to GitHub Pages.
- **SUT relationship**: `ocarina-example` tests Igoristan. The two repos are designed together but kept separate.
- **Chaos is the point** (framing): a site that always works is useless for demoing a resilient framework. The chapter landing page maps each Ocarina mechanic to the Igoristan page that exercises it — `transient_errors`/replay (useAuth 10% fail, corsicamon 1/5 raises, dsed 30% error), `match_page`/`when` (dsed, madness), `Watcher` (chaotic-form), Redis cache+locks (useAuth OTP), file upload (sacred-upload), UI-side API key (corsicamon).

### Connections

- The test suite that targets Igoristan → Ch 07
- OTP coordination backend → Ch 06
- CI workflows for Igoristan → Ch 10

### Not covered here

The actual JS/TS implementation detail of each route's business logic — the primer describes routes structurally. Read the `igoristan` source for full implementation.
