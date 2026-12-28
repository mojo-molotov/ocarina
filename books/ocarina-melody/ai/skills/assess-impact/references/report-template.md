# Surface — the impact report

```markdown
# Impact assessment — <change> (<date>)

## Change

<one sentence> — origin: <SUT change | suite refactor | shared-component cause>. Entry node(s): <…>.

## Blast radius

| Node                     | Edge traced                    | Verdict                | Motion                        |
| ------------------------ | ------------------------------ | ---------------------- | ----------------------------- |
| `LoginPage._url`         | imports `LOGIN_URL`            | broken                 | update the constant reference |
| `login_as_demo_user`     | calls `open_login_page`        | reverify-only          | run the 12 tests wiring it    |
| `unauthenticated_access` | does NOT use the auth fragment | unaffected (by design) | none                          |

## Dependency slice

<the Mermaid diagram>

## Smoke-gate crossing

<none | which test, in or out, and what it now gates>.

## Recommended motions

<per verdict — dispatch below>.

## Verdict

<one line: N nodes affected — K broken, M behaviour-claims to re-verify, J gap-tests may flip; smoke <crossed / untouched>>.
```
