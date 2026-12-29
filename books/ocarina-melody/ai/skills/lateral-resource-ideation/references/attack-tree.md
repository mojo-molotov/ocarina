# Attack tree

```mermaid
flowchart TD
    GOAL["Reach another identity's resource through the address bar"]
    D1["Sequential ID"]
    D2["Sibling ID guess"]
    D3["URL fragment / query param"]
    GOAL --> D1 & D2 & D3
    D1 --> S1["Decrement the numeric record ID in the URL"]
    D2 --> S2["Swap in a sibling resource ID a real user could plausibly know"]
    D3 --> S3["Flip a visibility hint carried in the query string"]
```

Address-bar edits only — no crafted requests, no fuzzing; the line stays exactly where `CLAUDE.md` draws it.
