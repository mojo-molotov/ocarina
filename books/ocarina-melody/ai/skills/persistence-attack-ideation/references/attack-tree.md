# Attack tree

```mermaid
flowchart TD
    GOAL["Harden a gate through insistent, legitimate retry"]
    D1["Repetition"]
    D2["Timing"]
    D3["Alternate channel"]
    GOAL --> D1 & D2 & D3
    D1 --> S1["Re-submit the blocked action N times, unchanged"]
    D2 --> S2["Retry after a delay, or on a session boundary"]
    D3 --> S3["Reach the blocked action by URL after the UI refused it"]
```

Every retry is a legitimate user action — the test is whether the gate holds under insistence, not whether a payload slips through.
