# Walk the seven shapes against the SUT

For each shape × SUT:

- Does the SUT have this constraint? (Verify per `empiricism` if uncertain.)
- Is it specified — in the FRD, the SUT's public docs, or the gap inventory?
- Is the test fleet's current parallelism load below or above the threshold?
- If above (or close), is the symptom currently masquerading as something else (a §A-ENV-1 transport flake, an unexplained intermittent failure)?
