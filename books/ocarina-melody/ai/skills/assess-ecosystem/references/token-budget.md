# The token budget — bound the work explicitly

### How to set the budget

1. **At invocation, estimate remaining context-window tokens.** Default heuristic: assume the model's full window minus the visible-conversation
   footprint so far. If you can't estimate, default to **30% of the model's nominal window**.
2. **Allocate a fraction** — default **1/3** of remaining tokens for the whole assessment (all fetches + reading + producing the map). The user can
   override: `1/2`, `1/4`, an absolute cap like `30k tokens`.
3. **Plan fetches against the budget.** A typical fetch of a docs page lands in the 2k–10k-token range; a Stack Overflow thread, 1k–5k; a GitHub
   issue, 1k–8k. Build a **fetch shortlist** sized to fit, with priority order.
4. **Stop when the budget is spent.** Surface what you have. Don't keep fetching past the cap — the user invoked with a bound on purpose.

State the budget at the top of the map: _"Allocated ~20k tokens (1/3 of estimated remaining); spent ~17k across 6 fetches."_

### When to widen / narrow

- **Narrow** if the user said "quick scan" / "short", or the question is tightly scoped ("what does Chrome release-note say about BFcache in v131?").
  Drop to **1/4** or an absolute small cap.
- **Widen** if the user said "thorough" / "deep dive" and you have plenty of context. Up to **1/2**. Don't exceed half — leave room for the _use_ of
  the findings afterwards.
- **Hard cap regardless**: if a single fetch is going to blow more than **20%** of the allocated budget, skip it or summarize the URL rather than
  inhaling the page.
