### Key concepts

- **Adapters pattern**: Ocarina's core types are abstract. `ocarina-example` wraps them with project-specific defaults (browser options, env getters, reporter config). Every new project copies this adapter layer.
- **Scenario families**: login (auth flow), Corsicamon (API-backed game), randomness (4 levels of chaos), sacred upload (file handling). Each family covers happy, unhappy, and edge cases.
- **`HumanizedDriver`**: a `WebDriver` proxy that types like a person: slowly, with hesitations, typos and corrections. It intercepts `find_element*` only; everything else goes to the real driver.
- **Caches and locks**: `dogpile.cache.memory` for L1 caching (session tokens, OTP codes) + distributed Redis locks to prevent concurrent tests from generating multiple OTP codes simultaneously.
- **`EnvGetters`**: typed access to environment variables. Two `Literal` type parameters enumerate the allowed credential keys and value keys — accessing an undefined key is a type error.
- **`catch_me_if_you_can`**: the canonical `Watcher` example. Registers a lazy callback that fires when the chaotic form reaches an observable state. Documents the Watcher pattern in real use.
- **What a run leaves**: `run.py` gives the run an identifier and records the events of the loggers. A plugin then writes the manifest, and the dashboard that reads it, next to the DOCX and JSON reports.
- **CI**: `e2e.yml` spins up a Redis service container, downloads geckodriver manually, and runs the full e2e campaign against the live Igoristan site. Screenshots, logs and reports are kept for 30 days.
- **Source of truth** (framing): the Melody names `ocarina-example` *the* canonical reference — any "how do I do X" starts with "look at how it's done here". The chapter landing page shows the `main.py` bootstrap and the e2e `TestCycle` composition: mode `wait-for-all-smoke-tests`, 2 smoke campaigns (global + corsicamon) + 4 main campaigns (login, randomness, sacred upload, corsicamon).

### Connections

- Framework being used → Ch 02
- SUT being tested → Ch 05 (Igoristan)
- OTP backend called → Ch 06 (tests-workers)
- CI workflow detail → Ch 10
- AI-written equivalent → Ch 08

### Not covered here

Igoristan's actual route implementation (read Ch 05 or the source). Specific Selenium debugging procedures.
