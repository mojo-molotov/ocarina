### Key concepts

- **FP academic lineage**: Church → Moggi → Wadler → Wlaschin → Ocarina. The ROP implementation is grounded in formal mathematics, not invented.
- **AI as RL**: the analogy to Reinforcement Learning explains why Ocarina's strict typing and ISTQB vocabulary make AI co-authorship effective. The constraints are the reward signal.
- **Competitors' AI turn** (December 2026): Cypress has shipped `cy.prompt()`, official agent skills, `cypress tap`, Cloud MCP and an `llms.txt`; Playwright ships planner/generator/healer agents, an MCP server and a CLI; Robot Framework recommends the RobotCode CLI plus community skills. Ocarina's AI tooling is therefore no longer unique. Its remaining difference is design: a small, strictly typed grammar with ISTQB vocabulary, and no service to depend on.
- **Cypress parallelization**: built into the runner since 16.7 (`--workers`, `--shard`), without Cypress Cloud. Do not claim that it requires a paid plan.
- **SaaS refusal** has an economic argument: the SaaS industry's ARR fraud and LP/VC extraction model is documented. Ocarina's MIT + gift model is a political stance against this.
- **Why this chapter?**: Ocarina's technique (ROP, types, laziness, composition) is coherent because it's animated by an *ethic*. The ethic isn't decoration; it's what ruled out every feature, DSL and shortcut. Reading `02-ocarina/*` without this is like understanding the instrument without hearing the score.

### Connections

- Philosophy translated into code → Ch 01, Ch 02, Ch 11
- FP lineage in code → Ch 02 (railway, ROP), Ch 03
- AI integration → Ch 08, Ch 01 (`01-flip-the-problem.md`)

### Not covered here

Primary sources beyond what the primer cites.
