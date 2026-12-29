# The seven appropriateness lenses

### 1. Role-pair parity on sensitive resources

Two distinct roles with **identical access level** to the same resource. The parity itself is the question — distinct roles usually exist to make
distinct access choices. For example: a finance analyst and a customer-service rep both editing an order, or a junior dev and a security admin both
rotating production secrets.

- _"Roles A and B both have full read on R. Why are they distinct roles?"_
- _"If they need distinct names, do they need distinct access?"_

### 2. Cross-context role overlap

Roles from **different business contexts** with overlapping resource access. The classic shape: a customer-service rep and a compliance officer both
viewing the same investigation file, or a call-centre adviser and a police officer reading a citizen's case file at the same criticality level.

- _"Role A's purpose is X; role B's purpose is Y. Why do they meet on resource R?"_
- _"Is the overlap a legacy artifact, a deliberate cross-cutting choice, or a drift?"_

### 3. Access-level asymmetry vs role seniority

Junior role with higher access than the senior role above it. Usually a drift — the junior role inherited from a now-obsolete config; the senior role
was never re-evaluated.

- _"Role A is the junior version of role B; role A has create-write on R, role B has read-only. Inverted on purpose?"_

### 4. Read-all vs read-own boundaries

Roles with `read-all` access on resources where `read-own` would suffice for their job.

- _"Role A's daily work touches only their own assigned records. Why does the matrix grant read-all?"_

The lens is the principle of least privilege applied through the _role's actual workflow_, not through abstract reasoning.

### 5. Write access where read suffices

Roles with `write` on resources they only need to _consult_. Often a drift from "this role used to need to update X; we removed that need but kept the
permission".

- _"Role A's workflow no longer involves updating R. The matrix still grants write. Cleanup or intentional?"_

### 6. Implicit roles not in the matrix

Roles **referenced in tests, code, or the FRD prose** but absent from the matrix table itself. Reading the matrix alone misses these.

- _"The login test exercises a 'support' user; the matrix has 'agent' and 'admin' only. Where does 'support' fit?"_

This is also a `review-spec-gaps` finding; cross-reference.

### 7. Resource-grouping leakage

A resource that should be split into sub-resources (with distinct access) is treated as one.

- _"The matrix has one entry for 'patient record'. In practice, the record contains medical notes, payment info, and contact details. Should each have
  its own row?"_

The lens forces "resource" to be examined at the granularity the **business** cares about, not the granularity the spec chose.
