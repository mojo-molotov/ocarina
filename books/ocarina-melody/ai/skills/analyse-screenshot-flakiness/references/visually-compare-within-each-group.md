# Visually compare within each group

For each group, view all N shots side-by-side (or in sequence). For each shot, capture three observations:

- **Page content** — is the expected element present and in the expected state?
- **Overlay / chrome present** — banners, toasts, modals, iframes, widgets, system dialogs.
- **Anomaly score** — does this shot match the "clean" majority, or does it have an outlier element?

The most frequent image is a comparison point. Check it against the expected state. A rare frame may be the only correct one.

For moving content, align shots by gesture and phase before comparing pixels. Record theme, viewport, pixel density and reduced motion when available.
Compare a stable landmark and the affected region. For example, a moving label with a stationary hit area can look correct at rest. If every shot
differs, check for changing data, intentional variation and capture order. Use Path C when timing evidence supports it. Otherwise state what remains
unknown and which adjacent frames or event timestamps could resolve it. Without image access, report only what the logs show.
