# State the baseline, then run the profiling interview

Open with the invariant: the battery defaults to **Open**, and the profile can only narrow it. Then walk the seven dimensions **with the human** —
these are stakeholder decisions (contractual, legal, data-governance), not facts you can grep out of the repo. Frame it as profiling the engagement:

> "I'm going to set the latitude this suite operates under. The Holy Book assumes an open public demo — read the source, probe the live app, research
> on the web, public credentials. For each of these seven, tell me what _this_ engagement allows. Anything you don't restrict stays at the open
> default."

Ask per dimension; capture the setting **and the one-line reason** (the reason is what makes the rule defensible later — same discipline as
`understand-sut-constraints`' "is it specified?"). Where the codebase already hints at the answer (an NDA notice in the README, a private repo, a
`*.internal` SUT URL, secrets handled via a vault rather than `src/constants/`), surface the hint and **confirm** — don't infer the whole envelope
from one signal.
