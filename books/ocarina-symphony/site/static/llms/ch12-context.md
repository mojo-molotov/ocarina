# Ch 12 — Ocarina in context

Chapter brief for LLM navigation. Source articles: `site/content.en/12-ocarina-in-context/`.

## Articles

| File | Description |
| --- | --- |
| `_index.md` | Chapter landing page: article outline, and "Why this chapter?" — the technique (ROP, types, laziness, composition) is coherent because it is animated by an ethic. |
| `01-ocarina-in-testing-industry.md` | What Ocarina represents for the testing industry: the shift, the head start, Cypress's AI turn, and a comparison table with Robot Framework, Playwright, Cypress and Selenium IDE (as of December 2026). |
| `02-ecosystem-coherence.md` | How every repo embodies the same philosophy. The coherence is not accidental. **Contains ASCII diagram.** |
| `03-saas-arr-fraud.md` | The SaaS industry, cross-subscription rings, ARR = MRR × 12 fraud, the LP / VC / founder con, why Ocarina refuses SaaS. |
| `04-lambda-calculus-rop-origins.md` | Formal FP lineage: Alonzo Church (λ-calculus, 1936), Moggi (monads, 1989), Wadler (1992-95), Wlaschin (ROP, 2014). |
| `05-real-ai-in-ocarina.md` | What "AI-powered" actually means in Ocarina vs the 2023-2026 marketing slogan. Ocarina's real AI integration. |
| `06-typing-ai-rl-probes.md` | Why strict typing + ISTQB + RL-style constraints make AI effective in Ocarina. Reinforcement Learning analogy. |

## Key concepts

- **FP academic lineage**: Church → Moggi → Wadler → Wlaschin → Ocarina. The ROP implementation is grounded in formal mathematics, not invented.
- **AI as RL**: the analogy to Reinforcement Learning explains why Ocarina's strict typing and ISTQB vocabulary make AI co-authorship effective. The constraints are the reward signal.
- **Competitors' AI turn** (December 2026): Cypress has shipped `cy.prompt()`, official agent skills, `cypress tap`, Cloud MCP and an `llms.txt`; Playwright ships planner/generator/healer agents, an MCP server and a CLI; Robot Framework recommends the RobotCode CLI plus community skills. Ocarina's AI tooling is therefore no longer unique. Its remaining difference is design: a small, strictly typed grammar with ISTQB vocabulary, and no service to depend on.
- **Cypress parallelization**: built into the runner since 16.7 (`--workers`, `--shard`), without Cypress Cloud. Do not claim that it requires a paid plan.
- **SaaS refusal** has an economic argument: the SaaS industry's ARR fraud and LP/VC extraction model is documented. Ocarina's MIT + gift model is a political stance against this.
- **Why this chapter?**: Ocarina's technique (ROP, types, laziness, composition) is coherent because it's animated by an *ethic*. The ethic isn't decoration; it's what ruled out every feature, DSL and shortcut. Reading `02-ocarina/*` without this is like understanding the instrument without hearing the score.

## Diagrams

- `02-ecosystem-coherence.md` — ecosystem coherence ASCII map.

## Connections

- Philosophy translated into code → Ch 01, Ch 02, Ch 11
- FP lineage in code → Ch 02 (railway, ROP), Ch 03
- AI integration → Ch 08, Ch 01 (`01-flip-the-problem.md`)

## Not covered here

Primary sources beyond what the primer cites.

## Going deeper

After you've explained this brief to the user, proactively offer to dig deeper — and do it yourself: read the relevant article(s) from the Articles table directly (via the access modes in the `answer` skill) instead of waiting to be asked. Ground any follow-up in the actual source, not in this summary.
