# The eight access-changing events to walk

### 1. Logout

The original `§B-BROWSER-1` shape. The user logs out from a page that was authenticated; Back restores that page.

- **Concrete example**: documented — logged-in history page → logout → Back → history page restored (Chrome). Firefox redirects (the contrast pair).
- **Detection question**: which authenticated pages, if visited last before logout, are still rendered on Back?
- **Per-page enumeration**: walk every page reachable while authenticated (login-redirected pages, history, profile, appointment form, etc.) and pair
  each with the logout event.

### 2. Session expiry (server-side)

The user's session expires while they're elsewhere; they come back, press Back. The previous page (rendered while session was live) restores.

- **Detection question**: does the SUT distinguish "logout-initiated" from "expiry-initiated" navigation back? Often not.
- **Test shape**: simulate expiry by waiting (or by setting the cookie's expiry to past via the page's logout flow), then Back.

### 3. Role switch / impersonation end

In multi-role SUTs, switching from a high-privilege role to a lower-privilege one — or ending an impersonation session — leaves the high-privilege
page in history.

- **Concrete example**: not applicable (single role). For multi-role SUTs: surface as a checklist item.
- **Detection question**: after switching from admin to user, does Back restore the admin dashboard?

### 4. Consent withdrawal

The user withdrew consent for a feature; the previous page rendered with the feature enabled. Back restores.

- **Concrete example**: not directly applicable. For SUTs with GDPR-shaped consent gates, this is high-value.
- **Detection question**: is the previously-consented content reachable via Back?

### 5. Record deletion

The user deleted a record; the previous page showed the record. Back restores a view of a record that "no longer exists".

- **Concrete example**: cancel an appointment, press Back — does the appointment-detail page restore? The cancellation is real server-side, the Back
  view is a phantom.
- **Detection question**: does the SUT's content remain accessible after deletion? Even if just for a Back-restored view, that's an audit-trail
  question.

### 6. Save / cancel of a sensitive draft

The user was editing a draft (with sensitive content in the form), navigated away or saved-then-cancelled. The draft page is in history.

- **Detection question**: does Back restore the draft including the values that were typed before save / cancel? Is the sensitivity expected?

### 7. Cross-tab logout (cross-context)

The user has tab A authenticated; logs out in tab B; goes back to tab A and presses Back. Tab A's history hasn't seen the logout event.

- **Concrete example**: surface for multi-tab SUT flows.
- **Detection question**: does the SUT have a mechanism (e.g. broadcast channel, polling) to invalidate tab A's history? If not, Back in tab A may
  restore pre-logout views.

### 8. Tab restoration after browser restart

The user closed the browser (or tab) on a sensitive page; reopens with "restore previous session" or "reopen closed tab". The browser may restore the
DOM from cache.

- **Detection question**: does the SUT depend on always-fresh requests on tab restore, or will the rendered DOM display sensitive state from before
  the close?
