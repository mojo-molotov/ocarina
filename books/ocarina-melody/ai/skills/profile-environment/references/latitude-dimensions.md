# The seven latitude dimensions

### 1. Source access — may the LLM read the SUT's source?

- **Open** (CURA): the SUT is open source; `gh api repos/<org>/<repo>/contents/<file> --jq '.content' | base64 -d` is the worked-example command. The
  `CLAUDE.md` rules _"Verify SUT behaviour — don't theorise"_ and _"Inspect the SUT for security / spec gaps"_ lean on this hard.
- **Source-available** — readable under licence/NDA terms, but reads may be logged, time-boxed, or limited to named files. Reading is allowed; bulk
  cloning or pulling the whole tree may not be.
- **Closed** — browser + FRD only. The LLM never sees server code. The two source-reading rules above are **suspended**: every server-side claim must
  be verified through the browser (rendered HTML, visible errors, URL changes) or against a contract artifact (OpenAPI / GraphQL schema) if one is
  provided — never by reading source, because there's no source to read.

**Why it matters:** half the `CLAUDE.md` hard-won rules ("read the PHP", "cite the file/function inline", "grep the rest for the same pattern") assume
source access. On a closed SUT those rules don't just not-apply — following them is impossible, and a profile that doesn't say so leaves the LLM
inventing source citations it can't have.

### 2. Live-system probing — may a throwaway probe hit the running SUT, and which deployment?

- **Open** (CURA): `write-a-probe` drives the live demo freely — that's the point of a probe, to remove inference by observing runtime state.
- **Staging-only** — probes may hit a staging/UAT deployment but **never production**. The reason is usually that prod carries real data or real
  users, or that prod traffic is monitored and a probe looks like an incident.
- **No live probing** — `write-a-probe` is suspended against this SUT. The LLM verifies from artifacts (recorded HAR, provided fixtures, the FRD, a
  contract schema) instead. `empiricism`'s "verify before encoding" still holds — but the verification instrument can't be a live probe.

**Why it matters:** a probe is the battery's empirical instrument. When it's off, the LLM must _say_ "this rests on the FRD's claim, unverified
against the live system" rather than silently proceeding as if it had probed — the difference between an honest gap and a fabricated certainty.

### 3. Data sensitivity — what is the test data, and what may touch the report?

- **Open** (CURA): hardcoded public demo credentials (`John Doe` / `ThisIsNotAPassword`) live in `src/constants/`; screenshots in the DOCX proofs show
  whatever the demo renders, because none of it is real.
- **Synthetic** — purpose-made test accounts, no real PII, but credentials are still secrets (project secret-handling convention; never in source).
- **Real / regulated** — the SUT holds real PII, PHI, financial, or otherwise regulated data. This reaches deep into the suite: **screenshots and DOCX
  proofs embed the rendered page**, so a proof of a page showing real data _is_ a data leak that lands in `.reports/` and possibly a PR. The profile
  must impose redaction/masking, restrict where reports may go, and forbid real values in test names, log messages, and datasets (which `CLAUDE.md`
  already routes through `src/constants/` — but now those constants are secrets, not public literals).

**On every engagement**, no real personal data in the inputs, even when the app has no account and no database: the proofs copy them.

**From "synthetic" on**, secrets come from the environment through `EnvGetters`, with a gitignored `.env` locally and the CI's secrets in the
pipeline, and the accounts are made for the tests with the fewest rights possible.

**Why it matters:** the report pipeline is built to be _shared_ (DOCX proofs, JSON results, PR artifacts). Under real data that sharing becomes
exfiltration. This is the dimension most likely to cause real harm, so it's the one to ask about most carefully.

### 4. Egress & confidentiality — may information leave the environment?

- **Open** (CURA): `assess-ecosystem` researches the SUT on the open web; findings can go in a public GitHub PR; the SUT name and URLs are public.
- **Limited** — web research allowed in general but the SUT's name/URLs/internal details must not be sent to external services (so
  `assess-ecosystem`'s queries are scrubbed, or it's run only against the SUT's _own_ public docs).
- **Air-gapped / NDA** — no egress. `assess-ecosystem` and any web fetch or search of SUT-related material are suspended; nothing about the SUT goes
  to a public repo; even the conversation is confidential. PRs and findings stay in the private repo.

**Why it matters:** several skills reach outward by default (web research, public PR descriptions). Under an NDA those defaults breach the engagement.
The profile names what may cross the boundary so the LLM doesn't have to guess mid-task.

### 5. Security-testing ceiling — the invariant floor, restated per engagement

`CLAUDE.md`'s _"Security testing is functional and static — never active"_ is the ceiling for **every** engagement and **cannot be raised** (see the
invariant above). What the profile records here is whether the engagement _lowers_ it further:

- **Default** (CURA): functional + static gap analysis is welcome — read the source for gaps, write functional tests that exercise security-relevant
  behaviour through the normal UI.
- **Static suspended** — closed source (dimension 1) removes the static half by force; only functional-through-the-UI security behaviour remains.
- **Security testing out of scope entirely** — the engagement wants functional coverage only, no security-relevant tests at all, even the
  through-the-UI ones (no "submit empty date to check server-side validation", no "assert no CSRF input"). Some clients scope security to a separate
  vendor and want the functional suite to stay clear of it.

**Why it matters:** this dimension only ever subtracts. Writing it down stops the LLM from treating CURA's rich gap-analysis worked examples as a
licence to go hunting for gaps on an engagement that didn't ask for them.

### 6. Autonomy & approval cadence — what may the LLM do before a human signs off?

- **Open** (CURA): the battery's standard cadence — surface analyses for sign-off (every `review-*` / `assess-*` skill), but author tests and run them
  freely, with the one hard gate that `CLAUDE.md` already sets: **dataset changes stop and ask** ("Datasets are authoring decisions").
- **Sign-off before runs** — the LLM may author, but running anything against the live SUT needs a human present / explicit go-ahead (common when runs
  cost money, touch shared state, or are monitored).
- **Surface-only** — the LLM proposes; a human applies every edit. No autonomous writes to the suite at all.

**Ask about the runs without a human present** (away, batch, overnight). By default, the LLM stops before any live run with a new dataset. The human
may sign a clause that pre-authorises a precise kind of data, for example fictitious values on forms that store nothing. The LLM never writes this
clause itself, and an approval after the run does not exist.

**Ask who owns the anti-bot protection**, if there is one. An exemption by a secret header needs the owner's agreement, recorded here.

**Why it matters:** this is the literal human↔LLM interaction contract the engagement wants. The default cadence is tuned for a throwaway demo where a
bad run costs nothing; raise the stakes and the human wants more gates. Stating the cadence once, up front, beats re-negotiating it on every action.

### 7. Change surface — what may the LLM touch in the repo and its pipeline?

- **Open** (CURA): author tests/POMs/scenarios, push branches, open PRs to a public repo. `setup-environment` already fences the genuinely off-limits
  surfaces (it doesn't edit CI workflows; it never touches the SUT).
- **Restricted repo** — no pushing to certain branches, no PRs to the client's repo (work lands on a fork or a delivery branch), CI is owned by the
  client and never edited.
- **Sandbox only** — work stays in a local working copy; nothing is pushed anywhere until a human moves it.

**Why it matters:** the open default assumes the LLM owns the repo it's working in. On a client engagement it usually doesn't, and "open a PR" — a
no-op courtesy on a public demo — can be a boundary violation.
