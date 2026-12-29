# Attack tree

```mermaid
flowchart TD
    GOAL["A sensitive page restored from BFcache after access changed"]
    E1["Logout"]
    E2["Role downgrade"]
    E3["Consent withdrawal"]
    GOAL --> E1 & E2 & E3
    E1 --> S1["back() onto the history page after logout"]
    E2 --> S2["back() onto an admin view after a role change"]
    E3 --> S3["back() onto gated content after withdrawing consent"]
```

Each leaf is a back-button press — confirm with the `back()` → `refresh()` check (per `CLAUDE.md`).
