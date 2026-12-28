# What "appropriate" means here

Useful framings the audit borrows from when surfacing a question (mirror the _benevolent QA_ tone from `review-spec-gaps`):

- _"Is it intended that role A and role B both have write access to R?"_
- _"Role A has read-all on R; role B has read-own. Is the asymmetry deliberate, or did it drift?"_
- _"Role A is referenced in the FRD; role B is implied by the test scenarios but isn't in the matrix. Is the spec complete?"_

Phrasings to **avoid**:

- ~~"This is a privilege-escalation vulnerability."~~
- ~~"Role A clearly has too much access."~~
- ~~"You forgot to restrict role B."~~
