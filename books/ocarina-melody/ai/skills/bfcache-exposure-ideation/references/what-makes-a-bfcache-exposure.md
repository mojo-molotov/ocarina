# What makes a BFcache exposure

Three conditions must coincide:

1. **A page rendered with sensitive content** (an authenticated dashboard, a record being edited, a list of records visible only to a role).
2. **An event that changes the user's access** (logout, expiry, role switch, consent withdrawal, record deletion).
3. **A back-navigation primitive that restores the pre-event render** (Back button, Forward, tab restore, `history.back()` via a UI link).

When all three line up, the user sees data they no longer have access to — _via legitimate browser interaction_. Whether the SUT considers this a
vulnerability is a product decision; the skill's job is to surface every line-up so the team can decide.
