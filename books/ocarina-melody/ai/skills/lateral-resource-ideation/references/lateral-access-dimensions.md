# The seven lateral-access dimensions

### 1. Sequential ID enumeration

The user changes a numeric ID by ±1 (or by larger steps) in the address bar.

- **Concrete example**: the SUT's session-based model doesn't expose resource IDs in URLs prominently (verify per `empiricism`). For SUTs that do:
  walk every numeric-ID URL and pair each with a ±1, ±10, ±1000 lateral move.
- **Detection question**: does the SUT respond with content, with a generic 403/404, or with a tailored "you don't have access to this record"?
- **Note**: a tailored response can be itself a side channel (existence-vs-permission disclosure); the audit surfaces _both_ the access question and
  the response-shape question.

### 2. Predictable-pattern guessing

The IDs follow a pattern (date, sequence with padding, predictable slug). The user guesses neighbouring values.

- **Test shape**: enumerate URLs along the pattern, observe responses.
- **Detection question**: same as §1 — and additionally, _does the pattern itself leak information_ (e.g. a tomorrow's-date URL revealing draft
  state)?

### 3. Resource-type lateral swap

The user keeps the same ID but changes the resource type in the path.

- **Concrete example**: `…/appointment/<id>` → `…/history/<id>` → `…/profile/<id>`. Do the URLs even share an ID space? If yes, swapping the segment
  may expose neighbouring data.
- **Detection question**: does the SUT validate that the ID belongs to the resource type, or just looks it up?

### 4. Query-parameter scope expansion

The user modifies a query parameter to broaden the access scope.

- **Examples**: `?scope=mine` → `?scope=all`; `?user_id=42` → `?user_id=43`; `?team=marketing` → `?team=finance`.
- **Detection question**: does the server validate the scope against the session's permissions, or trust the parameter?

### 5. Query-parameter constraint removal

The user removes a query parameter that was acting as a filter.

- **Examples**: drop `?status=published` (was filtering to public posts; without it, drafts may show); drop `?owner=me` (was filtering to own
  records).
- **Detection question**: does the SUT enforce defaults when constraints are absent, or interpret absence as "no constraint"?

### 6. Pagination beyond owned range

The user manipulates pagination parameters to walk past their own data.

- **Examples**: `?page=1` (owned) → `?page=999`; `?offset=0&limit=10` → `?offset=10000&limit=100000`.
- **Detection question**: does pagination return only the caller's records on every page, or does an out-of-range page return _some_ records from
  another tenant / user?

### 7. Fragment / anchor manipulation

URLs with state encoded in the fragment (`#…`). The user changes the fragment.

- **Examples**: `#section=public` → `#section=private`; `#tab=overview` → `#tab=admin`.
- **Detection question**: is the fragment a UI hint (purely client-side) or does the SUT condition on it for content visibility? Often the former,
  occasionally the latter — and the latter is the risky case.
