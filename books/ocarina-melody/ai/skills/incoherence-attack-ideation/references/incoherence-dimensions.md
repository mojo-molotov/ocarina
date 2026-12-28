# The six incoherence dimensions

### 1. Temporal incoherence (same actor, overlapping times)

The actor commits to being in two places (or two states) at the same moment.

- **Concrete example**: book an appointment with Dr. A at 10:00 and Dr. B at 10:00 on the same day. Each booking is legal; the patient can't be in two
  exam rooms.
- **Real-world inspiration**: same hotel guest checked in to two rooms in two cities at overlapping nights.
- **Test shape**: book A; observe whether B is rejected or silently accepted. Cross-ref `empiricism` to verify the SUT's actual behaviour first.
- **Business impact**: double-booked clinical resources, no-show penalties, billing ambiguity.

### 2. Spatial incoherence (same actor, infeasible travel)

The actor commits to being in two places whose travel time exceeds the gap between actions.

- **Concrete example**: book an appointment at clinic X (city A) at 10:00 and at clinic Y (city B, 300 km away) at 10:30. Geographically impossible.
- **Real-world inspiration**: same passenger boarding two flights with overlapping flight times in different airports.
- **Test shape**: requires the SUT to expose location for each booking. If the SUT doesn't (verify via FRD / source), the scenario is _static analysis
  only_ — note as "SUT lacks location model; incoherence undetectable", not "SUT has a bug".
- **Business impact**: phantom bookings, fraud-shaped scheduling, audit trail breakage.

### 3. Biographical incoherence (same actor, contradictory identity facts)

The actor declares contradictory facts about themselves across forms.

- **Concrete example**: register profile with birthdate 1990; later submit a form declaring age 70. Or: declare two different insurance numbers under
  the same user account, both individually valid. Or the reverse: one insurance number registered with two different birthdates.
- **Real-world inspiration**: same person declaring two different birth countries on visa-adjacent forms.
- **Test shape**: submit form A, submit form B with contradictory value; observe whether the SUT cross-checks. Most SUTs don't.
- **Business impact**: insurance fraud, identity-laundering, compliance failure.

### 4. Causal incoherence (effect before cause)

The actor performs an action whose timestamp precedes its supposed precondition.

- **Concrete example**: book a follow-up appointment dated _before_ the initial consultation. Each is a legal future date when considered alone; the
  ordering violates causal sense.
- **Real-world inspiration**: a return-flight booking dated before the outbound. A wedding-anniversary entry dated before the marriage record.
- **Test shape**: create A; create B with a date < A's date and a "follow-up" relationship. Observe.
- **Business impact**: clinical-protocol violation, audit-trail nonsense, billing-cycle corruption.

### 5. Quantitative incoherence (sums / counts that can't be physically true)

The actor's actions, summed, exceed a real-world physical bound.

- **Concrete example**: book appointments totalling 30 hours of clinical time in a single day. Each booking is a legal duration; the sum is
  impossible.
- **Real-world inspiration**: same person claiming gym attendance summing to >24 h in one day.
- **Test shape**: loop bookings, sum the durations, verify whether the SUT enforces any per-day cap.
- **Business impact**: resource exhaustion masquerading as legitimate scheduling.

### 6. Relational incoherence (relationships that contradict each other)

The actor creates two relationships that can't both be true.

- **Concrete example**: register as the _patient_ on appointment A and as the _guardian_ on appointment B for a child whose declared birthdate makes
  A's patient impossible (the patient role would predate the guardian's adulthood).
- **Real-world inspiration**: same SSN as both employee and dependent on the same payroll record.
- **Test shape**: create relationships A and B; verify whether the SUT detects the contradiction.
- **Business impact**: fraud, benefits abuse, regulatory exposure.
