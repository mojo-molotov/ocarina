# Component-`drive_page` transitions — same rule, named explicitly

Two practical points:

- **The verify is on the destination POM, not on the component.** A `drive_page(act(on_sidebar, logout_session))` is followed by an
  `act(on_home, verify_homepage)` — either as a second act inside the same `drive_page` (when the destination POM is already in scope of that
  `drive_page`'s acts) or as the first act of the next `drive_page`.
- **A component `drive_page` that does NOT transition is out of scope.** A hypothetical `drive_page(act(on_sidebar, open_sidebar))` that only slides
  the menu in — no navigation — has nothing for this skill to flag. The screenshot rule's exception may still apply to it (was the slide-in visible to
  the user?), but that is a different audit.

In the worked example (<https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>), the post-logout test family
(`post_logout_bfcache_exposure`, `post_logout_server_invalidation`, `post_logout_access`, `post_logout_frenetic_navigation`, `rapid_logout_relogin`'s
cycle logouts, and `logout.py`'s two data-driven cases) all have a `drive_page` whose terminal act is `logout_session` / `logout_via_sidebar`. Each
one is exactly the case this rule targets. Expect them to surface as **Violations** on a first run — and check the proposed fix per file: in most of
them the homepage isn't the focus, so the cheapest fix is a small intermediate `drive_page` with `act(on_home, verify_homepage)`; in `logout.py` the
verify is _already_ present (it owns the homepage frame), so it's the correct shape, not a violation.
