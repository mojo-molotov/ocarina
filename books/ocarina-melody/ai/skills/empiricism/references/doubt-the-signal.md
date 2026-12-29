# Doubt the signal

Seven checks before an observation becomes a finding. Each one answers a false conclusion that was really published.

1. **Print before you attribute.** Print the `outerHTML`, the attributes and the parent of an element before you cite it. An advertisement container
   was blamed on the app; the advertiser's script had created it. If you cannot tell who created the element, it is not a finding about the SUT.
2. **List the controls before you say "it does not exist".** List the visible buttons, links and fields before and after the action. A feature was
   declared missing, while its button appeared only once the field ended in `.eth`.
3. **Write two possible causes, and what ruled one out.** A list with one entry means that the probe was looking for a confirmation.
4. **Read the output of a repair before you reason on it.** "I reinstalled it and nothing changed" is false if the output shows that nothing was
   downloaded.
5. **Check a big finding once more.** A privacy breach, a missing feature, a blocked policy: one more check that tries to prove it wrong.
6. **Prove that a new red test can be green.** Point a "no request to this host" check at a host that nobody calls: it must pass. Then restore it. For
   a check on the page, try it on a state known to be good.
7. **Drop a test that fails in its own preparation.** It says nothing about the defect. Write the open question in the gap inventory.

## The exception of a gap test

Choose or create a subclass of `KnownGapError` for it, and check that neither it nor a parent class is in `transient_errors`.
