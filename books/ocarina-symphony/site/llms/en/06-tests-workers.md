### Key concepts

- **Three endpoints**: `/api/otp`, `/api/otp-history`, `/api/corsicadex`. That is the entire backend.
- **OTP purpose**: Igoristan's fake auth requires a TOTP code. Parallel test runs can't share a TOTP seed directly (race conditions). `tests-workers` provides a coordination point: each test calls `/api/otp` to get the current code, which is stored in Redis with a timestamp. `/api/otp-history` lets tests assert that the right code was used.
- **Corsicadex**: a static lookup table (Pokédex-style) for Corsica-themed entries used by one of Igoristan's routes. The endpoint is a pure lookup — no state.
- **Vercel Edge**: deployed to Vercel's edge network. The `runtime: "edge"` pragma means the functions run in V8 isolates, not Node.js. This constrains available APIs — hence Upstash (REST-based Redis, edge-compatible) instead of standard Redis clients.
- **Authorization**: every endpoint checks for a shared API key. Tests must supply it via header or query param.
- **No GitHub CI**: `tests-workers` has no GitHub Actions workflows. Deployment is handled automatically by Vercel on push to main. **Contains ASCII diagram** (article 07).
- **Deliberately tiny** (goals): ~7 TypeScript files total (3 endpoints, 2 `lib/`, 1 `consts/`) plus `package.json`/`vercel.json`, "deployable in 30 seconds" by a human (`pnpm install` → `vercel env add` → `vercel deploy`). It is the only repo in the ecosystem under **ISC** (not MIT), kept from the Vercel scaffold default.

### Connections

- The SUT that consumes OTP → Ch 05 (Igoristan, `03-use-auth.md`)
- The test suite that calls `tests-workers` → Ch 07 (`08-caches-locks.md`, OTP scenario)
- Vercel deploy flow → Ch 10 (`07-tests-workers-vercel.md`)

### Not covered here

Live Redis key state, current OTP values, Vercel environment variables. Real-time environment state is never documented in the primer.
