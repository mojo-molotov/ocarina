# Tension with `--workers N`

`CLAUDE.md` is firm: `--workers ≥ 2`, never `--workers 1`. Visual mode and `--workers N > 1` are not mutually exclusive — N concurrent windows is what
happens — but they jostle for focus and clutter the screen. Two paths:

- **Visual run is for diagnosing one specific test.** Pair `--not-headless` with `--only <test-id>` (or a small subset). The saturation guarantee from
  `--workers N` is irrelevant when the goal is _"watch one journey by eye"_. Keep workers ≥ 2 if the test interacts with a shared SUT resource; just
  know two windows will jockey.
- **Visual run is for a full cycle, demo-shaped.** Accept the multi-window jostling — that _is_ the demo, multiple browsers exercising the SUT in
  parallel. Put windows on a wide monitor; resign yourself to focus drift.

Never use this skill as a back door to `--workers 1`. If the user reaches for it, surface the rule from `CLAUDE.md` and let them confirm — don't
elide.
