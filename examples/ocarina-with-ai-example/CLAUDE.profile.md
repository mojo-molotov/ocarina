# Engagement profile — CURA Healthcare (29 December 2026)

> Written with the `profile-environment` skill. A profile **tightens** the rules for one engagement and never loosens them. CURA is the most open case
> there is, so this one tightens nothing: it shows the seven settings, and what a real engagement would have to change.

## Profile: Open

| Dimension        | Setting             | Reason                                                                 |
| ---------------- | ------------------- | ---------------------------------------------------------------------- |
| Source access    | open                | The PHP is public: `katalon-studio/katalon-demo-cura`                  |
| Live probing     | live                | A public demo, made to be tested. No load, no flood                    |
| Data sensitivity | public              | One demo account, printed on the login page. No real person            |
| Egress           | open                | Nothing here is confidential                                           |
| Security ceiling | functional + static | The hard line of `CLAUDE.md`. No engagement moves it                   |
| Autonomy         | author + run        | The approved datasets may run without asking. A new one is shown first |
| Change surface   | own repo            | Through a pull request                                                 |

## Rules in force this engagement

- **The deployed app has the last word.** It differs from the source on GitHub: the source adds a CSRF token to the form, the live form has none.
- **Never change the page to reach the server.** No removed `required`, no forged field. The missing date check is documented from the source
  (`IDENTIFIED_GAPS.md` §G-DATA-1), not tested.

## Unchanged (still at open default)

- All seven dimensions.
