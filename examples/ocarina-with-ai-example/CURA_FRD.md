# CURA Healthcare Service — Functional Requirements Document

**Document Version:** 2.0  
**Date:** 2026-12-29  
**Status:** Discovery Phase (from application enumeration)  
**Scope:** Functional requirements for CURA Healthcare Service demo application  
**Application URL:** https://katalon-demo-cura.herokuapp.com/

---

## 1. Executive Summary

CURA Healthcare Service is a web-based appointment scheduling platform that enables patients to book healthcare facility visits. The application
provides a simple workflow: authenticate, select a facility and healthcare program, specify visit date and optional comments, and receive appointment
confirmation. Users can review their appointment history and manage their profile.

**Primary user:** Patient seeking healthcare appointment scheduling  
**Primary business function:** Appointment booking and history tracking  
**Target environment:** Cloud-hosted (Heroku) SaaS

---

## 2. System Overview

### 2.1 Application Purpose

CURA Healthcare Service allows patients to:

- Authenticate with credentials
- Schedule medical appointments at one of three facilities
- Select healthcare program (Medicare, Medicaid, or None)
- Indicate hospital readmission status
- Provide additional visit comments
- View appointment history
- Manage personal profile

### 2.2 Key Stakeholders

- **Patients:** End users booking appointments
- **Healthcare Facilities:** Three centers (Tokyo, Hongkong, Seoul)
- **System Administrators:** Managing user accounts and data

### 2.3 Deployment

- **Hosting:** Heroku (cloud-based)
- **Access:** Web browser (unauthenticated landing page, authenticated workflows)
- **Availability:** 24/7 assumed (demo application)

---

## 3. User Roles & Personas

### 3.1 Authenticated Patient

- **Capabilities:** Book appointments, view history, access profile
- **Requirements:** Valid login credentials
- **Access Level:** Full application (appointment form, history, profile, logout)

### 3.2 Unauthenticated Visitor

- **Capabilities:** View homepage, access login page
- **Requirements:** None (public access)
- **Access Level:** Homepage and login page only; redirected from protected pages

### 3.3 Demo User

- **Pre-configured account:** John Doe / ThisIsNotAPassword
- **Purpose:** Test and reference user for demo/onboarding
- **Status:** Publicly documented on login page

---

## 4. Functional Requirements

### 4.1 Authentication

#### REQ-AUTH-1: User Login

- **Actors:** Unauthenticated visitor
- **Trigger:** Click "Make Appointment" or navigate to login
- **Input Fields:**
  - Username (text input, ID: `txt-username`, placeholder: "Username")
  - Password (password input, ID: `txt-password`, placeholder: "Password")
- **Actions:**
  - User enters credentials
  - Clicks "Login" button
  - System submits POST to `/authenticate.php`
- **Success Outcome:**
  - Redirect to appointment form (`/#appointment`)
  - Sidebar navigation changes: Home, History, Profile, Logout links appear
  - Session established (cookie-based)
- **Failure Outcome:**
  - Redirect back to login page
  - Error message displayed: "Login failed! Please ensure the username and password are valid."
  - Session not established
- **Business Rules:**
  - Case-sensitive credential matching (inferred from demo account)
  - Empty credentials: server displays "Login failed! Please ensure the username and password are valid." error message
  - Demo account: `John Doe` / `ThisIsNotAPassword` available for testing

#### REQ-AUTH-2: Session Management

- **Behavior:** Session persists across page navigation within authenticated area
- **Logout:** Clicking "Logout" in sidebar clears session, redirects to homepage; subsequent access to `/history.php` redirected to homepage (session
  invalidated — verified)
- **Protected Page Access:** Unauthenticated users accessing `/appointment.php`, `/history.php`, or `/profile.php` redirected to homepage (not to
  login) — all three verified
- **Timeout:** Not documented; assumed persistent for demo

#### REQ-AUTH-3: Demo Account Visibility

- **Location:** Login page, read-only input fields labeled "Demo account"
- **Display:** Username and password values shown in plain text
- **Purpose:** Enable test/demo user self-service

---

### 4.2 Appointment Booking

#### REQ-APT-1: Appointment Form Access

- **Trigger:** Authenticated user, "Make Appointment" button or direct navigation to `/#appointment`
- **Form Display:** Multi-field form in section ID `#appointment`
- **Form Action:** POST to `/appointment.php#summary`
- **Required Fields:** Visit Date only
- **Optional Fields:** Facility, Healthcare Program, Hospital Readmission, Comment

#### REQ-APT-2: Facility Selection

- **Control Type:** Dropdown select, ID: `combo_facility`
- **Options (mutually exclusive):**
  1. Tokyo CURA Healthcare Center
  2. Hongkong CURA Healthcare Center
  3. Seoul CURA Healthcare Center
- **Default:** Tokyo CURA Healthcare Center (first option)
- **Business Logic:** User must select one facility per appointment

#### REQ-APT-3: Hospital Readmission

- **Control Type:** Checkbox, ID: `chk_hospotal_readmission` _(note: typo in ID)_
- **Label:** "Apply for hospital readmission"
- **Value:** "Yes" when checked, absent when unchecked
- **Business Logic:** Binary flag indicating readmission eligibility
- **Default State:** Unchecked (optional)

#### REQ-APT-4: Healthcare Program Selection

- **Control Type:** Radio button group, name: `programs`
- **Options (mutually exclusive):**
  1. Medicare (ID: `radio_program_medicare`)
  2. Medicaid (ID: `radio_program_medicaid`)
  3. None (ID: `radio_program_none`)
- **Default:** Medicare (pre-selected)
- **Business Logic:** Patient indicates their primary insurance/healthcare program

#### REQ-APT-5: Visit Date

- **Control Type:** Text input with datepicker, ID: `txt_visit_date`
- **Format:** dd/mm/yyyy (e.g., 15/05/2026)
- **Placeholder:** "dd/mm/yyyy"
- **Validation:**
  - **Client-side:** HTML5 `required` attribute enforces non-empty
  - **Server-side:** **(BUG CANDIDATE)** Missing validation; server accepts empty/invalid dates and confirms appointment without error
- **Datepicker:** Bootstrap datepicker (data-provide="datepicker"), calendar icon (span.glyphicon-calendar)
- **Business Logic:** Patient specifies preferred visit date

#### REQ-APT-6: Comment Field

- **Control Type:** Textarea, ID: `txt_comment`
- **Rows:** 10 (display rows)
- **Placeholder:** "Comment"
- **Validation:** None (optional free text)
- **Character Limit:** Not enforced (assumed no server-side limit)
- **Business Logic:** Patient provides optional medical history or special requests

#### REQ-APT-7: Book Appointment Button

- **Control Type:** Submit button, ID: `btn-book-appointment`
- **Label:** "Book Appointment"
- **Action:** Submits form via POST to `/appointment.php#summary`
- **Behavior on Submit:**
  - Form data sent to server
  - Server processes and stores appointment
  - Redirect to confirmation page (section ID `#summary`)

---

### 4.3 Appointment Confirmation

#### REQ-CONF-1: Confirmation Display

- **Trigger:** Successful appointment booking
- **Location:** Section ID `#summary`
- **Heading:** "Appointment Confirmation"
- **Lead Text:** "Please be informed that your appointment has been booked as following:"

#### REQ-CONF-2: Confirmation Fields

- **Display:** Read-only summary of submitted data
- **Fields shown (in order):**
  1. Facility (ID: `facility`) — value submitted from `combo_facility`
  2. Hospital Readmission (ID: `hospital_readmission`) — value: "Yes" or absent
  3. Healthcare Program (ID: `program`) — value from `programs` radio group
  4. Visit Date (ID: `visit_date`) — value submitted from `txt_visit_date`
  5. Comment (ID: `comment`) — value submitted from `txt_comment`
- **Format:** Each field displayed as plain text paragraph
- **Navigation:** "Go to Homepage" button (redirects to `/`)

---

### 4.4 Appointment History

#### REQ-HIST-1: History Page Access

- **Trigger:** Authenticated user, "History" in sidebar or navigation to `/history.php#history`
- **Location:** Section ID `#history`
- **Heading:** "History"
- **Content:** List of patient's past appointments (or empty if no appointments)

#### REQ-HIST-2: Appointment Card Display

- **Card Structure:** Bootstrap panel (`panel panel-info`)
- **Panel Heading:** Visit date (format: dd/mm/yyyy)
- **Panel Body:** Appointment details in label-value pairs

#### REQ-HIST-3: History Entry Fields

- **Fields displayed per appointment:**
  1. **Facility** (ID: `facility`) — facility name
  2. **Apply for hospital readmission** (ID: `hospital_readmission`) — "Yes" or "No"
  3. **Healthcare Program** (ID: `program`) — program name
  4. **Comment** (ID: `comment`) — comment text
- **Formatting:** Two-column layout (label left, value right)
- **Chronology:** Most recent (latest calendar date) first — **GAP: CURA renders in submission order, never sorts by date (see §9.8)**

#### REQ-HIST-4: Empty History

- **Condition:** No appointments booked
- **Display:** "No appointment." text (verified empirically)
- **Navigation:** "Go to Homepage" button (ID not enumerated; located by text)
- **Session behaviour:** Demo account resets between sessions — history is empty on every fresh login, before any booking in the current run.
  REQ-HIST-4 is fully testable.

---

### 4.5 Patient Profile

#### REQ-PROF-1: Profile Page

- **Trigger:** Authenticated user, "Profile" in sidebar or navigation to `/profile.php#profile`
- **Location:** Section ID `#profile`
- **Heading:** "Profile"
- **Current Status:** Page exists but contains no editable form fields — verified (see §9.2)
- **Business Logic:** Reserved for future patient data management (name, contact, insurance, etc.)

---

### 4.6 Navigation & Site Structure

#### REQ-NAV-1: Unauthenticated Navigation

- **Available Links:**
  - CURA Healthcare (home)
  - Home
  - Login
  - Make Appointment (calls to action; redirects to login)
- **Menu:** Sidebar toggle (ID: `menu-toggle` to open, `menu-close` to close)

#### REQ-NAV-2: Authenticated Navigation

- **Available Links:**
  - CURA Healthcare (home)
  - Home
  - History
  - Profile
  - Logout
- **Menu:** Sidebar toggle (same as unauthenticated)
- **Primary CTA:** "Make Appointment" button on homepage (redirects to `/#appointment`)

#### REQ-NAV-3: Homepage

- **URL:** `/` or `/index.php`
- **Content:** Landing page with service description, contact info
- **Address:** 550 Pharr Road NE Suite 525, Atlanta, GA 30305
- **Phone:** (678) 813-1KMS
- **Email:** info@katalon.com (mailto link)
- **Social Links:** Facebook, Twitter, Dribbble (placeholder links)
- **Back-to-Top:** Fixed button appears after scrolling past 250px

#### REQ-NAV-4: Scroll Behavior

- **"Back to Top" Button (ID: `to-top`):**
  - Appears when user scrolls past 250px from top
  - Smooth scroll animation to top (1000ms duration)
  - Hidden on initial page load

---

## 5. Use Cases & User Flows

### 5.1 Happy Path: New Patient Books Appointment

1. **Precondition:** Patient has valid credentials; no prior appointments
2. **Steps:**
   - Navigate to homepage
   - Click "Make Appointment"
   - Enter username and password
   - Click "Login"
   - _System redirects to appointment form_
   - Select facility (or accept default Tokyo)
   - Check "Apply for hospital readmission" if applicable
   - Select healthcare program (or accept default Medicare)
   - Enter visit date (dd/mm/yyyy format)
   - Enter optional comment
   - Click "Book Appointment"
3. **Result:**
   - Appointment confirmed; user sees confirmation page with submitted data
   - Appointment appears in History

### 5.2 Happy Path: Patient Manages Existing Appointments

1. **Precondition:** Patient is authenticated and has prior appointments
2. **Steps:**
   - Click "History" in sidebar
   - Review past appointments (displayed as cards with dates and details)
   - Click "Go to Homepage" to exit
3. **Result:**
   - Patient can view all booked appointments with their details

### 5.3 Unhappy Path: Invalid Login

1. **Precondition:** Patient enters incorrect credentials
2. **Steps:**
   - Navigate to login page
   - Enter incorrect username or password
   - Click "Login"
3. **Result:**
   - System redirects back to login page
   - Error message appears: "Login failed! Please ensure the username and password are valid."
   - Session not established; user remains unauthenticated

### 5.4 Unhappy Path: Unauthenticated Access Attempt

1. **Precondition:** User tries direct URL to protected page without session
2. **Steps:**
   - Navigate to `/appointment.php`, `/history.php`, or `/profile.php` without login
3. **Result:**
   - System redirects to homepage (`/`)
   - User must login via "Make Appointment" CTA or login link

### 5.5 Edge Case: Missing Visit Date Submission

1. **Precondition:** User submits appointment form without entering visit date
2. **Steps:**
   - Fill facility, programs, readmission as desired
   - Leave visit date empty
   - Click "Book Appointment"
3. **Current Behavior:** _(BUG CANDIDATE)_
   - Server accepts empty date
   - Confirmation page displays empty/missing date value
   - Appointment recorded without date in history
4. **Expected Behavior (inferred):**
   - Server should reject submission with validation error
   - User returned to form with error message

---

## 6. Data Requirements

### 6.1 User Account Data

- **Fields:** Username, Password
- **Storage:** Server-side (persistence not enumerated)
- **Authentication:** Form POST to `/authenticate.php`
- **Session:** Cookie-based (inferred)

### 6.2 Appointment Data

- **Fields:**
  - Facility (string: facility name)
  - Hospital Readmission (boolean: "Yes" or "No")
  - Healthcare Program (string: Medicare / Medicaid / None)
  - Visit Date (string: dd/mm/yyyy format)
  - Comment (string: optional free text)
- **Storage:** Server-side persistent (appears in history immediately)
- **Retrieval:** Via `/history.php` (paginated or all at once; not enumerated)
- **Format in Submission:** URL-encoded form data (POST body)

### 6.3 Patient Profile Data

- **Current State:** Not implemented (page exists but empty)
- **Potential Fields (inferred for future use):**
  - Name / Contact Information
  - Insurance Details
  - Medical History
  - Emergency Contact

---

## 7. Business Rules

| Rule                                                    | Rationale                                                  |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| Only authenticated users can book appointments          | Security; prevent anonymous submissions                    |
| Facility must be selected (3 options)                   | System design; three centers in operation                  |
| Healthcare program defaults to Medicare                 | UX; typical default for demo                               |
| Visit date field marked required (client-side)          | UX intent; enforce non-empty input                         |
| Hospital readmission is optional                        | Accommodates patients without readmission needs            |
| Comments are optional                                   | Flexibility for patient notes                              |
| Appointments immediately appear in history              | Real-time confirmation; user sees booking instantly        |
| Session clears on logout                                | Security; prevent unauthorized access after user departure |
| Unauthenticated users redirected to homepage, not login | UX choice (debatable; could redirect to login instead)     |
| Profile page exists but has no implementation           | Reserved for future feature development                    |

---

## 8. Non-Functional Considerations

### 8.1 Performance

- **Page Load:** Not explicitly documented; appears responsive
- **Form Submission:** Synchronous (no AJAX; full page redirect to confirmation)
- **Datepicker:** Bootstrap datepicker; client-side calendar widget

### 8.2 Usability

- **Responsive Design:** Bootstrap-based layout; sidebar collapses on mobile
- **Form Labels:** Clear labels with Bootstrap form styling
- **Placeholder Text:** Provided for text inputs (username, password, visit date, comment)
- **Read-Only Demo Credentials:** Visible on login page (aids testing and onboarding)

### 8.3 Security

- **HTTPS:** Assumed (Heroku URL pattern)
- **Session Handling:** Cookie-based; no explicit token or CSRF protection enumeration
- **Password Display:** Demo password shown in plain text on login page (acceptable for demo)
- **Validation:** Client-side only for visit date (server-side missing); no front-end sanitization enumeration

### 8.4 Accessibility

- **Labels:** Associated with form inputs (implicit in Bootstrap form-group structure)
- **Placeholders:** Provide hints but not primary labels
- **Aria Attributes:** Not enumerated (potentially missing for screen readers)

### 8.5 Browser Compatibility

- **Metadata:** Viewport meta tag for mobile scaling
- **No IE-Specific Fallbacks:** Implied modern browser assumption
- **Datepicker:** Bootstrap-based; no custom date input polyfill enumerated

---

## 9. Known Issues & Constraints

### 9.1 Server-Side Date Validation Gap

- **Issue:** Visit date field marked `required` (client-side HTML5 attribute) but server does not enforce validation
- **Evidence:** `appointment.php` compares the names of the submitted fields with a fixed list, then stores them. It never reads the value of
  `visit_date` (`IDENTIFIED_GAPS.md` §G-DATA-1).
- **Impact:** Invalid appointments can be created; data integrity risk
- **Status: BUG / GAP**, documented from the source. No test: a user cannot send an empty date, and the suite does not modify the page to do it. The
  client-side validation test (`Appointment - Missing visit date is correctly rejected`) passes.
- **Recommendation:** Implement server-side date format and presence validation before booking confirmation

### 9.2 Profile Page Not Implemented

- **Issue:** Profile section exists but contains no editable fields or functionality
- **Status:** Appears to be placeholder for future development
- **Impact:** User cannot update personal information; limited value of profile navigation link
- **Recommendation:** Either implement profile editing or remove navigation link pending development

### 9.3 Redirect Behavior Inconsistency

- **Issue:** Unauthenticated access to protected pages redirects to homepage (`/`), not to login page
- **UX Impact:** Users must click "Make Appointment" CTA again to reach login; adds friction
- **Alternative:** Could redirect directly to `/profile.php#login` for faster re-authentication
- **Recommendation:** Clarify redirect intent; consider updating to login page redirect for UX improvement

### 9.4 HTML Typo in Element ID

- **Issue:** Hospital readmission checkbox has ID `chk_hospotal_readmission` (missing 'i' in "hospital")
- **Impact:** Minor; functional but inconsistent naming
- **Recommendation:** Fix typo in future refactoring for consistency

### 9.5 Empty Credentials Handling

- **Behavior:** POST with empty username and password displays the standard login failure error message: "Login failed! Please ensure the username and
  password are valid."
- **UX Impact:** User receives clear feedback that the submission failed and must re-enter credentials
- **Status:** No issue — error handling is present and functional

### 9.6 Undefined Multiple Appointment Constraints

No booking uniqueness or conflict rules are specified in any requirement. Server-side, `appointment.php` simply runs
`array_push($_SESSION['history'], $_POST)` after checking the POST contains exactly the five expected keys — no uniqueness check, no date conflict
check, no rate limit. The following scenarios have been tested:

**Duplicate bookings** (same facility, same date, same programme, same patient)

- **Expected (reasonable):** A healthcare system must not accept two identical bookings for the same slot.
- **Actual (source-verified):** No uniqueness check exists in `appointment.php`. The duplicate is accepted server-side.
- **Test observation:** Firefox sees the second confirmation and the test fails as designed. Chrome under `--workers 3` intermittently fails to
  receive the second confirmation page (see §9.10), which the test interprets as rejection — a false negative against this gap. Treat the firefox
  result as authoritative.
- **Status: BUG / GAP** — No uniqueness constraint enforced. Test `Appointments - Duplicate booking` intentionally fails (in firefox) to document
  this.

**Overlapping appointments / geographic impossibility** (same date, geographically remote facilities)

- **Expected (reasonable):** A patient cannot physically attend appointments in Tokyo and Seoul on the same day. The system should reject the second
  booking as a slot-occupation (ghost-booking) attack. CURA records dates only — same-day is the finest testable granularity.
- **Actual (source-verified):** No cross-facility check exists in `appointment.php`. Both bookings are appended to history.
- **Test observation:** Same chrome-vs-firefox split as the duplicate case above — firefox observes the gap, chrome workers=3 false-negatives via
  §9.10.
- **Status: BUG / GAP** — No cross-facility date-conflict check enforced. Test `Appointments - Overlapping appointments` intentionally fails (in
  firefox) to document this.

**Saturation** (rapid-fire bookings, same facility, consecutive dates, single session)

- **Expected (reasonable):** Legitimate bookings on different dates should all be accepted. No artificial rate limit expected for sequential
  submissions.
- **Actual (source-verified):** No rate limit or session-state check in `appointment.php`. All bookings append to history.
- **Test observation:** Firefox: all 5 bookings confirm cleanly in a single session. Chrome under `--workers 3`: the second-in-a-row booking
  intermittently fails to receive a confirmation page (§9.10), causing the test to fail at booking 2. The CURA behaviour itself is "no limit" — the
  chrome failure is a transport-layer artifact, not a CURA rate limit.
- **Status: PASS in firefox; chrome failure is the §9.10 artifact, not a CURA limit.**

### 9.7 Past Date Booking Accepted

- **Issue:** Patients can book appointments for dates that have already passed; no temporal validation is enforced.
- **Expected (reasonable):** A healthcare scheduling system must not accept visit dates in the past.
- **Actual:** Booking with yesterday's date produces a confirmation; the appointment appears in history.
- **Status: BUG / GAP** — Test `Appointment - Past date booking accepted (FRD §9.7 gap)` intentionally fails to document this.
- **Recommendation:** Implement server-side date validation to reject visit dates earlier than today.

### 9.8 History Ordering: Submission Order, Not Date Order

- **Issue:** Appointment history is not sorted by visit date as REQ-HIST-3 requires ("most recent date first"). It is rendered in submission order.
- **Source-verified mechanism:** `appointment.php` appends with `array_push($_SESSION['history'], $_POST)`; `views/page_history.php` iterates
  `foreach ($_SESSION['history'] as $appointment)`. No `usort()` / `ORDER BY` / no sort step exists in either file. The first booking submitted ends
  up at the top of the list, the last booking submitted at the bottom, regardless of visit date.
- **Expected (per REQ-HIST-3):** History is sorted by visit date, most recent first.
- **Actual:** History is sorted by submission time, oldest submission first. In our test (earlier-date booked first, later-date booked second), this
  surfaces as the earlier-dated card appearing above the later-dated one — but that's a side effect of submission order, not date ordering. If a
  patient booked next year's appointment today and then tomorrow's appointment, the year-from-now card would still appear above the tomorrow card.
- **Status: BUG / GAP** — Test `Journey - History ordered most-recent date first` intentionally fails to document this.
- **Recommendation:** Add a descending sort by `visit_date` before rendering the history loop.

### 9.9 No CSRF Token in Deployed Forms

- **Issue:** The CURA source on GitHub (`katalon-studio/katalon-demo-cura`) renders a hidden CSRF input on the appointment form via
  `$antiCSRF->insertHiddenToken()`. The **deployed** `https://katalon-demo-cura.herokuapp.com/` does not render this input — verified empirically by
  reading the live `<form>` HTML: only `facility`, `hospital_readmission`, `programs`, `visit_date`, `comment` fields are present, no hidden token.
  The login form similarly has no CSRF token. `authenticate.php` performs no CSRF check on login.
- **Impact on tests:** Comments and test designs that assumed a "session CSRF token consumed after first booking" pattern are based on the github
  source, not the deployed app. The deployed app has no token to consume. Two consecutive bookings in one session work fine when run solo.
- **Impact on CURA:** Real CSRF vulnerability — any cross-origin POST to `appointment.php` with the right field names will create a booking for an
  authenticated user. Out of scope to exploit; documented because it surfaces while debugging seemingly-CSRF-shaped test failures.
- **Status:** SECURITY GAP (not currently tested for; documented to prevent future test designs from re-deriving the false CSRF theory).

### 9.10 Rapid-POST Drop Under `--workers 3` (shared-dyno contention)

- **Observation:** Under `--workers 3` against the live Heroku eco dyno, a rapid second-in-a-row POST from one of the three parallel workers
  intermittently fails to navigate to its expected redirect within 10 s — on appointment POSTs (browser stays on `/#appointment` instead of reaching
  `appointment.php#summary`).
- **Matrix-wide, not browser-specific:** the trigger is three browser instances hammering one low-concurrency dyno. Observed reproducing on chrome in
  this campaign's runs; firefox stayed clean in the same runs but is exposed to the identical contention — not shown immune, only not-yet-seen
  failing.
- **Not a CSRF issue:** per §9.9, the deployed CURA forms have no CSRF input.
- **Not a SUT bug at single-worker:** one worker books two consecutive appointments cleanly in ~200–600 ms each.
- **Cause:** Heroku eco-dyno concurrency limit hit by near-simultaneous POSTs from parallel workers.
- **Handling:** `TimeoutException ⊆ WebDriverException` is in `transient_errors`, so a single occurrence auto-retries. A failure surviving all retries
  is this contention at full load, not a code regression.
- **Affected tests:** `Appointments - Saturation`, `Journey - History ordered most-recent date first`. Can also produce false-negatives in the
  duplicate/overlapping gap tests (a silent 2nd-submit drop is misread as CURA-rejection).
- **Note:** `rapid-logout-relogin` was once listed here. Its chrome failure was a different artifact — Chrome's password-breach modal swallowing
  post-login input (`IDENTIFIED_GAPS.md` §A-ENV-2), since fixed in the chrome driver adapter — not shared-dyno contention.
- **Status:** Documented in test strategy §7 and `IDENTIFIED_GAPS.md` §A-ENV-1.

### 9.11 Authenticated Views Recoverable via Browser Back-Forward Cache (Chrome)

- **Observation:** After logout, the browser back button can redisplay a previously-visited authenticated page (`history.php`) in Chrome — the
  authenticated view is restored from Chrome's back-forward cache with no server round-trip, so the logout redirect never fires. Firefox re-requests
  the page and the server correctly 302-redirects to the homepage.
- **CURA is not at fault server-side:** `history.php` sends `Cache-Control: no-store, no-cache, must-revalidate` / `Pragma: no-cache` / a past
  `Expires`, and the server-side session is genuinely invalidated — a reload or any fresh request redirects. Chrome's back-forward cache restores the
  snapshot regardless. This is a browser-behaviour finding, detailed in `IDENTIFIED_GAPS.md` §B-BROWSER-1.
- **Impact:** A shared-machine user who logs out and walks away leaves an authenticated-looking view one back-press away until the tab is reused. The
  content is a stale snapshot, not live data (the server rejects any fresh request), but it is still an authenticated view exposed post-logout.
- **Recommendation:** Send `Clear-Site-Data: "cache", "cookies"` on the logout response so the snapshot is evicted regardless of the browser's
  back-forward-cache policy.
- **Status:** BROWSER-INTERACTION GAP — server-side behaviour correct, hardening recommended. Covered by the multi-browser matrix:
  `Logout - Back-button does not restore authenticated history view` and `Logout - Session holds under back-forward stress (3 cycles)` (both Chrome
  red / Firefox green) and `Logout - Server-side session invalidation enforced on reload` (green on both).

---

## 10. Out of Scope (Not Enumerated)

- Email notifications or appointment reminders
- SMS or phone integration
- Cancellation or rescheduling of appointments
- Payment processing or insurance verification
- Multi-language support
- Accessibility testing beyond visual inspection
- Performance metrics or load testing thresholds
- Disaster recovery or backup procedures
- API documentation or third-party integrations
- Admin interface for staff or facility management

---

## 11. Document Revision History

| Version | Date       | Author     | Changes                                                                                                                                          |
| ------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.0     | 2026-12-29 | QA Analyst | §9.1: documented from the source instead of a test that removed the `required` attribute                                                         |
| 1.9     | 2026-05-06 | QA Analyst | Added §9.8: history ordering reversed — CURA shows earliest date first, contradicting REQ-HIST-3; reclassified ordering test as intentional FAIL |
| 1.8     | 2026-05-05 | QA Analyst | Added unauthenticated /profile.php redirect test; all three protected pages now verified; corrected document version header                      |
| 1.7     | 2026-05-05 | QA Analyst | Verified REQ-AUTH-2 post-logout invalidation and unauthenticated appointment redirect; confirmed REQ-HIST-3 ordering and REQ-PROF-1 empty state  |
| 1.6     | 2026-05-05 | QA Analyst | Added §9.7: past-date bookings accepted; no temporal validation enforced                                                                         |
| 1.5     | 2026-05-05 | QA Analyst | Updated §9.1: server-side date validation confirmed absent via JS bypass; status BUG/GAP                                                         |
| 1.4     | 2026-05-05 | QA Analyst | Reclassified §9.6 overlapping as BUG/GAP: geographic impossibility is a slot-occupation attack                                                   |
| 1.3     | 2026-05-05 | QA Analyst | Rewrote §9.6 with verified test results: duplicate gap confirmed, overlapping and saturation PASS                                                |
| 1.2     | 2026-05-05 | QA Analyst | Added §9.6: documented undefined constraints for multiple/concurrent appointments                                                                |
| 1.1     | 2026-05-05 | QA Analyst | Corrected §4.1 and §9.5: empty credentials do show error message (verified via HTTP probe)                                                       |
| 1.0     | 2026-05-03 | QA Analyst | Initial discovery and enumeration from live application and public sources                                                                       |

---

## Appendix A: URLs & Endpoints

| Page               | URL                                         | HTTP Method | Protected      |
| ------------------ | ------------------------------------------- | ----------- | -------------- |
| Homepage           | `/` or `/index.php`                         | GET         | No             |
| Login              | `/profile.php#login`                        | GET         | No             |
| Authenticate       | `/authenticate.php`                         | POST        | No             |
| Appointment Form   | `/#appointment` or `/index.php#appointment` | GET         | Yes            |
| Appointment Submit | `/appointment.php`                          | POST        | Yes            |
| Confirmation       | `/appointment.php#summary`                  | GET         | Yes (via POST) |
| History            | `/history.php#history`                      | GET         | Yes            |
| Profile            | `/profile.php#profile`                      | GET         | Yes            |
| Logout             | `/authenticate.php?logout`                  | GET         | Yes            |

---

## Appendix B: Form Element Reference

| Element              | Type              | ID                         | Name                   | Options/Values           | Required | Default   |
| -------------------- | ----------------- | -------------------------- | ---------------------- | ------------------------ | -------- | --------- |
| Username             | Text Input        | `txt-username`             | `username`             | —                        | Yes      | Empty     |
| Password             | Password Input    | `txt-password`             | `password`             | —                        | Yes      | Empty     |
| Facility             | Select Dropdown   | `combo_facility`           | `facility`             | Tokyo, Hongkong, Seoul   | No       | Tokyo     |
| Hospital Readmission | Checkbox          | `chk_hospotal_readmission` | `hospital_readmission` | "Yes" / unchecked        | No       | Unchecked |
| Healthcare Program   | Radio Group       | `radio_program_*`          | `programs`             | Medicare, Medicaid, None | No       | Medicare  |
| Visit Date           | Text + Datepicker | `txt_visit_date`           | `visit_date`           | dd/mm/yyyy               | Yes\*    | Empty     |
| Comment              | Textarea          | `txt_comment`              | `comment`              | Free text                | No       | Empty     |

\* Client-side `required` attribute; server-side enforcement missing.

---

## Appendix C: Public Test Repositories Found

1. **Katalon Studio Official Sample:**
   - [Sample WebUI tests project (Healthcare sample) | Katalon Docs](https://docs.katalon.com/katalon-studio/docs/health-care-prj.html)
   - Scope: TC1 (login), TC2 (appointment booking)

2. **Cypress Implementation:**
   - [GitHub - Himu143/Web-Automation-Katalon-Demo-With-Cypress](https://github.com/Himu143/Web-Automation-Katalon-Demo-With-Cypress)
   - Files: `LoginTest.cy.js`, `MakeAppointmentTest.cy.js`
   - Test Data: Seoul facility, Medicaid program, readmission enabled

3. **Playwright Implementation (Archived):**
   - [GitHub - nemanjaKolaric/JavaScript_Playwright_https-katalon-demo-cura.herokuapp.com](https://github.com/nemanjaKolaric/JavaScript_Playwright_https-katalon-demo-cura.herokuapp.com)
   - Status: Read-only archive (Feb 2023)
   - Scope: Login, menu options, appointment form

---

**End of Functional Requirements Document**
