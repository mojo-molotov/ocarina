# Layer 2 — hypothesis-confirmation paths

The confirmation tools, in order of cost (cheapest first):

| Tool                                                     | When                                                                          | How                                                                                                                   |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **DevTools — Network tab**                               | "Did this navigation hit the server?" / "What did the server return?"         | F12 → Network → repeat the step. Inspect status, headers, response.                                                   |
| **DevTools — Application → Back/forward cache** (Chrome) | "Was that page served from BFcache?"                                          | F12 → Application → Back/forward cache → "Test back/forward cache".                                                   |
| **DevTools — Application → Storage**                     | "What's in the session cookie?" / "Did the cookie expire?"                    | F12 → Application → Storage → Cookies → `<domain>`.                                                                   |
| **DevTools — Console**                                   | "What did the page's JS log?"                                                 | F12 → Console.                                                                                                        |
| **Reload (`Cmd+R` / `F5`)**                              | "Was this restored from cache vs a real fresh request?"                       | A reload forces a server round-trip. If `back()` shows X but reload shows Y, you have a cache layer involved.         |
| **`curl -v <URL>`**                                      | "What does the server actually return on a request from outside the browser?" | Terminal. `-v` for headers, `-I` for HEAD-only.                                                                       |
| **PHP source**                                           | "What does the deployed server logic actually do?"                            | `gh api repos/<sut-org>/<sut-repo>/contents/<file>.php --jq '.content' \| base64 -d`                                  |
| **Comparison to the gap inventory**                      | "Is this already a documented gap / env artifact?"                            | Read the file. If the symptom matches §A-ENV-1, §A-ENV-2, or a `G-*` / `B-*` entry, the explanation is already there. |

Render this layer as a small section that follows the manual repro:

```markdown
## If you want to confirm a hypothesis

The observation can be ambiguous on first sight. Tools to firm it up:

- **<Suspected cause A>**: <tool> + <one-line how to read the result>.
- **<Suspected cause B>**: <tool> + <one-line how to read the result>.
- **The symptom might match a documented artifact**: see the gap inventory <entry-ref> if it fits.
```

Keep it short. The point is to _unblock_ the user, not to walk them through every diagnostic in the kitchen.
