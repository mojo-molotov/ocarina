---
sticky: 1
description: Hello it's me, your new best friend!

date: 2026-05-16

head:
  - - meta
    - property: og:image
      content: https://mojo-molotov.github.io/ocarina/melody/assets/content/docs/creatives/mojo-playing-ocarina.png
llmsNote: 'Having an AI agent write and review tests: installation, daily use, what stays with humans, every skill.'
---

# Using Ocarina with AI

An agent like _Claude Code_ knows how to write an Ocarina test. It also knows how to invent, with the same confidence, how the application under test
behaves.

Ocarina's types catch some of its mistakes: a step called on the wrong page does not _compile_. But no compiler knows whether a form rejects a past
date. For that, this book gives the agent two things: **rules**, which it reads in every conversation, and **skills**, written procedures that it
opens when it needs them.

All of it was built while testing CURA, Katalon's public demo application.  
[📖 The complete project is here, worth keeping open alongside.](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example)

## An agent that guesses

During that project, a comment appeared in the test code:

```python
# CSRF token consumed after first booking  # <- [!] Assumed, never observed.
```

The explanation was plausible: CURA's source code, public on GitHub, does add a token to the form. So the tests started logging out and back in
between two bookings, to "refresh the token", and the comment was copied from one file to the next.

But the live version is not the one on GitHub.  
Here are all the fields of its form:

```text
facility / hospital_readmission / programs / visit_date / comment
```

**There is no token.**  
All that code worked around an imaginary problem.

This is where the rule behind all the others comes from: **whatever we claim about the application, we have observed.** Reading the source code gives
a lead. To confirm it, the agent looks at the live page or writes a _probe_, a small throwaway script that replays the action and prints what happens.
And when it doesn't know, it says so.

## Installation

Start by cloning the book next to the test project:

```bash
git clone https://github.com/mojo-molotov/ocarina.git
```

Then open the agent in the test project, and ask:

> Read `../ocarina/books/ocarina-melody/ai/skills/setup-environment/SKILL.md` and follow it.

It asks whether to go with Selenium or Playwright, prepares the Python environment, copies the skills (into the project or a personal folder, as
preferred) and assembles the rules. In the end, the project contains this:

```text
my-project/
├── .claude/skills/     # * The procedures.
├── CLAUDE.md           # * The rules, adapted to the driver.
├── CLAUDE.local.md     # * The paths of this machine, outside Git.
└── CLAUDE.profile.md   # * The limits of the engagement, if there are any.
```

With an agent other than Claude Code, the rules go into `AGENTS.md`.

### At a client's

By default, the rules are those of a public demo: the agent may read the source code, probe the live application and use credentials that everyone
knows. **At a client's, that is rarely the case.**

So ask it to run `profile-environment`. It asks questions about the engagement (access to the code, personal data, what it may run on its own) and
writes the answers into `CLAUDE.profile.md`. That file can only **restrict** the rules. It never loosens them.

## Day to day

There is no command to remember: describe the situation, and the agent picks the skill.

### A test is red

> The last run is red, find out why.

The agent opens the report, the logs and the screenshots, then sorts the failures with `review-report`. On CURA, it comes across this one, for
example:

```text
✅  History section loaded
🛑  History not ordered most-recent date first
AssertionError: History ordering: expected '06/05/2027' before '27/12/2026', got indices 1 vs 0
```

The test is right: CURA lists the history in the order of the bookings, not of the visit dates. It is a known defect, and **this test is red on
purpose**. It stays red until the application is fixed, so the agent is not allowed to turn it green.

If the failure is unexpected, `diagnose-root-cause` takes over and looks for the cause, without taking yesterday's diagnosis at its word.

### A test is red one time out of ten

> This test fails now and then, find out why.

Running it again until it passes teaches us nothing. So `diagnose-flake-root-cause` first measures how often it fails, then looks for what makes that
rate change: the browser, the number of workers, another test running just before.

### The spec has changed

> The same slot can no longer be booked twice.

With `update-frd-and-tests`, the agent first corrects the project's specification, then the tests that depend on it. In that order, the spec remains
the reference, and the tests don't tell a different story.

### Something is missing

> What don't we test yet?

`extend-coverage` starts from the existing tests and suggests the next ones. For more twisted ideas, there are the _black-hat_ skills: book twice in a
row, press Back after logging out, chain valid steps that make no sense together.

Everything goes through the interface, as a user would. **No injection, no forged request**: those tests are another trade.

### A PR is on its way

> Review this branch before I push it.

Each `review-*` skill looks for a single kind of problem: dead code, a hard-coded URL, a comment that no longer tells the truth. `pr-report` then
writes the description.

## What stays in our hands

The agent suggests, and **we decide**:

- **the test data.** Choosing a date or a username means choosing what gets tested. So the agent presents its datasets before running anything;
- **what gets fixed.** A review skill returns a list and stops there;
- **the spec.** The agent points out a contradiction, but doesn't choose who is right.

And the AI does not run in the CI. A pipeline must give the same answer twice, so its failures are analyzed on our own machine, once the run is over.

## All the skills

Eleven families.

### Review (14)

They read the code or a report, and return a list of findings.

- `review-report` sorts the failures of a run.
- `review-spec-gaps` looks for what the spec doesn't say, and turns it into questions.
- `review-dead-code` finds the code that no test uses anymore.
- `review-compartmentalisation-leaks` finds URLs, selectors and numbers written in the wrong place.
- `review-hierarchy-naming` spots a suite with the same name as its campaign.
- `review-comment-drift` compares the comments with what the code does.
- `review-type-ignore` holds every `# type: ignore` to account.
- `review-match-candidates` finds the `if`/`elif` chains that would be clearer with `match`.
- `review-unverified-transitions` finds the page changes that nobody checks.
- `review-submit-dispatchers` finds the forms that are always submitted with a click, never with the Enter key.
- `review-intent-collisions` finds green tests that only hold thanks to a bug, and will break the day it is fixed.
- `review-suite-stability` runs the suite several times and compares the results.
- `review-watcher-misuse` checks that watchers only report problems.
- `review-watcher-emissions` rereads what they reported, even when the test is green.

### Analyse (6)

They look for the cause of a failure.

- `diagnose-root-cause` is for a test that fails every time.
- `diagnose-flake-root-cause` is for a test that fails now and then.
- `analyse-flakiness`, `analyse-fixture-flakiness`, `analyse-watcher-flakiness` and `analyse-screenshot-flakiness` are its experiments: on passing
  errors, test setup, watchers and screenshots.

### Black-hat (6)

They imagine what a clever, hurried or stubborn user would do with the interface.

- `business-logic-vulnerability-ideation` twists the business rules.
- `incoherence-attack-ideation` combines valid steps into something absurd.
- `persistence-attack-ideation` insists on an action that was refused.
- `lateral-resource-ideation` changes an identifier in the address bar.
- `bfcache-exposure-ideation` presses Back after logging out.
- `permission-appropriateness-audit` asks whether the access rights are the right ones.

### Comprehend (5)

For joining an unfamiliar project.

- `assess-test-base` takes stock of the tests.
- `assess-impact` follows everything that a change will touch.
- `assess-ecosystem` searches the public documentation, within a budget set in advance.
- `understand-sut-constraints` finds the limits of the application that get in the way of parallel tests.
- `understand-ocarina` looks for the answer in this book.

### Pick (3)

- `pick-logs`, `pick-screenshots` and `pick-reports` find the files of the last run.

### Author (11)

They produce a document, a dataset or tests.

- `empiricism` checks a behavior before writing it into a test.
- `write-a-probe` writes a probe, then deletes it once the answer is written down.
- `write-test-strategy` writes the test strategy from the suite.
- `plan-test-effort` gives a first estimate of the testing effort.
- `assess-product-risks` builds the risk matrix with the team, using the PRISMA method.
- `design-pairwise-datasets` cuts down the combinations when a form has too many parameters.
- `extend-coverage` suggests the next tests.
- `update-frd-and-tests` carries a spec change through.
- `manual-reproduction-guide` explains how to reproduce a bug by hand.
- `manage-backlog` keeps `BACKLOG.md` up to date.
- `pr-report` writes the description of a PR.

### Refactor (2)

- `refactor-fragmentation` groups the steps that several scenarios repeat.
- `introduce-pom-retries` adds retries inside a POM.

### State (1)

- `question-state` checks the state of the machine and the application before trusting a result.

### Setup (2)

- `setup-environment` installs the environment, the skills and the rules.
- `profile-environment` sets the limits of the engagement.

### Audit (1)

- `audit-ai-setup` takes stock of a suite and its rules, worth running from time to time.

### Run (1)

- `propose-visual-review` prepares the launch command, with or without a visible browser. We run it ourselves.

## Exposed resources

- https://mojo-molotov.github.io/ocarina/melody/llms.txt
- https://mojo-molotov.github.io/ocarina/melody/llms-full.txt
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.playwright.md
- https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
- https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf

<llm-exclude>

---

![Mojo playing ocarina](/assets/content/docs/creatives/mojo-playing-ocarina.png)

<p align="center" class="good-work-mojo-msg"><i>Oh wow!<br/>You tweaked it a lot, Mojo reader.</i></p>

---

<p align="center" class="inspiring-quote">"On Earth and Space, he has all the tricks."</p>

<p align="right" class="inspiring-quote-author">―&nbsp;▒▒█𝚃𝙾𝙿 𝚂𝙴𝙲𝚁█𝚃 //&nbsp;𝚂𝙲𝙸 //&nbsp;𝙽▒▒▒▒𝙾𝙵𝙾𝚁𝙽</p>

</llm-exclude>
