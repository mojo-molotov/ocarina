# Reference profiles — shorthand, not boxes

The seven dimensions are set **independently** (a SUT can be open-source _and_ hold real PII — dimension 1 "open", dimension 3 "real"). But three
recurring combinations are worth a name as a starting vocabulary:

| Profile          | 1 Source  | 2 Probing | 3 Data    | 4 Egress   | 5 Security            | 6 Autonomy        | 7 Change surface |
| ---------------- | --------- | --------- | --------- | ---------- | --------------------- | ----------------- | ---------------- |
| **Open** (CURA)  | open      | live      | public    | open       | functional+static     | author + run      | own repo / PRs   |
| **Internal**     | available | staging   | synthetic | limited    | functional+static     | run with sign-off | delivery branch  |
| **Confidential** | closed    | none      | real      | air-gapped | functional only / OOS | surface-only      | sandbox          |

Pick the closest as a starting point, then adjust each dimension to what the engagement actually grants. The table is a conversation-starter; the
per-dimension settings are the real output. Never report only the tier label — the dimensions are what the rules are generated from.
