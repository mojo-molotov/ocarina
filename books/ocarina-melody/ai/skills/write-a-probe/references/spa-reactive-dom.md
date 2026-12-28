# SPA / reactive DOM — the traps

On a server-rendered site (a PHP template) the DOM is complete the instant `driver.get()` returns — a bare print of `page_source` is the real page. On
a single-page app it is not, and three shortcuts silently break:

- **`page_source` straight after `get()` is the shell.** You print a loading skeleton or an empty `<div id="root">` and conclude "element absent".
  Wait for a real content marker first (the production wait condition, or Playwright's auto-wait). Never answer "does X render?" off an un-waited
  `get()`.
- **`page_source` is one snapshot.** A reactive DOM re-renders continuously; a single capture can catch a torn intermediate state no user ever saw.
  Wait for a stable condition, then capture — and for a transition, capture at named checkpoints, not once.
- **Raw HTTP never sees SPA-rendered content.** `httpx.get(url)` returns the shell; the content arrives afterwards over fetch. Raw HTTP answers
  headers / status / redirects — nothing about what the user actually sees.
- **Client-side routing is not an HTTP redirect.** An SPA route change is a history `pushState`: `current_url` changes with no server round-trip.
  Observing "the redirect chain" via `current_url` catches only _server_ redirects — for client-side navigation, watch the fetch traffic instead (CDP
  / Playwright network events).

The exact-target rule already shields **interaction** probes: mirror the production wait condition and you inherit whatever SPA-timing handling the
suite already has. These traps bite the **observation** probes — the ones reaching for `page_source` and raw HTTP as shortcuts.
