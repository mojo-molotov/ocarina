# Attack tree

```mermaid
flowchart TD
    GOAL["A set of individually-legal steps, impossible as a whole"]
    D1["Temporal"]
    D2["Spatial"]
    D3["Quantitative"]
    GOAL --> D1 & D2 & D3
    D1 --> S1["Two appointments, same hour, two facilities"]
    D2 --> S2["Two visits, one date, two cities"]
    D3 --> S3["More bookings than the stay window allows"]
```

Every step in every leaf is legal on its own — the incoherence is the _set_, surfaced through the normal UI.
