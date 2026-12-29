# Worked example

From a session against <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>:

Finding: _"After logout, pressing Back in Chrome leaves the History page on screen; in Firefox the same press redirects to the homepage. The
difference is Chrome's back-forward cache restoring a `no-store` page."_

Layer 1 — manual repro (Chrome):

1. Open Chrome, navigate to `https://<sut-url>/profile.php#login`.
2. Log in as `DEMO_USERNAME` / `DEMO_PASSWORD`. Land on the "Make Appointment" page.
3. Navigate to `https://<sut-url>/history.php`. See "History" heading + "No appointment." + "Go to Homepage" button.
4. Open the hamburger menu (top-right `☰`) → click `Logout`. Land on the marketing homepage.
5. Press the browser Back button (◀ or `Cmd+[`).
6. **Observe** — Chrome shows the History page again (URL = `…/history.php`).

Layer 2 — hypothesis confirmation:

- **Is this BFcache?** Press `Cmd+R` (reload). If reload redirects to `/`, the server is doing its job — `back()` served a cached snapshot. (BFcache.)
- **DevTools proof**: F12 → Application → Back/forward cache → "Test back/forward cache". Chrome reports the page as eligible / served from BFcache.

Layer 3 — contrast (Firefox):

- Repeat steps 1–5 in Firefox. At step 6, Firefox re-requests `/history.php`, the server sees no session, returns a 302 to `/`. You land on the
  marketing homepage, no stale History view.

Cross-references: documented in the gap inventory (§B-BROWSER-1) and in the FRD's known-bugs section.

That's the artifact. It went into the GAPS entry and stayed there.
