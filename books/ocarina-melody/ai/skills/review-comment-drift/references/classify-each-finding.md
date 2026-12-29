# Classify each finding

| Tier      | When                                                                                                                                                      |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **High**  | SUT claim contradicted by the current PHP / live HTML / probe. The comment actively misleads — would seed a workaround if a future contributor trusts it. |
| **High**  | Mechanical drift the audit can prove: `Flow:` chain mismatched, `Pre-fragments` mismatched, named-symbol no longer exists.                                |
| **Maybe** | "Why" rationale cites an incident; need user judgment on whether it still applies.                                                                        |
| **Maybe** | Selector comment claims something about the DOM that needs a live check (probe required).                                                                 |
| **Low**   | Stylistic / cosmetic drift — typo, outdated phrasing, slightly stale wording where the claim is still substantially right.                                |
