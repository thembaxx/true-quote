# Renewal wedge facilitator kit

Five-family concierge test for the January medical aid renewal check. This is
one user-facing test only: fresh participants, real renewal letters, no other
category and no second flow in the same session.

- **Experiment:** `renewal-wedge` in the register
- **Kill date:** 2027-01-15 (no verdict by then means killed)
- **Follow-on gate:** `one-flow-gate` by 2027-01-22 (this protocol plus legal
  and POPIA review, a live contact channel and a screen-reader pass, then a
  capped medical-only beta)

## What this test can win

At least 4 of 5 participants state the 2027 increase, the annual cost and the
plan's catch unprompted after using the renewal check. At least 3 of 5 ask for
the switch pack. Nothing here measures whether people like the design.

## Before the session (facilitator)

1. Read this script once before the first family. Do not change the wording
   between participants.
2. Use the public renewal page: `/renewal` on the deployed desk. Keep a printed
   switch pack and the fictional sample letter below in case a participant does
   not want to use their own letter.
3. Test on the participant's own phone where possible. If using a shared
   device, clear the browser session before and after; the desk stores the
   check only in the page and uploads nothing.
4. Have the consent script ready. Do not record audio or video unless the
   participant explicitly agrees on the form. Never photograph or keep the
   participant's letter without separate written consent.

### Consent script (read aloud)

> "I am testing whether this page makes a medical aid renewal letter easier to
> understand. I am not selling anything and this is not financial advice.
> Please do not type your ID number, membership number or medical conditions
> into the page. If you show me your letter, I will only note the scheme name,
> plan name and the monthly amount, not your personal details. You can stop at
> any time. Are you happy to continue?"

Record consent on a paper or offline form. Do not put participant names or
contact details in the shared notes.

## Task script (say this, nothing more)

Hand the participant their renewal letter (or the fictional letter). Say:

> "Use this page to check what your medical aid will cost in 2027 for your
> household. Keep thinking out loud. When you are finished, tell me what you
> would do next."

Then stay quiet. Use only these nudges:

- "Keep talking."
- "What would you do next?"

If they are stuck for more than a minute, note exactly where, then help them
continue. Do not explain the catch, the annual figure, the cut-off date or the
source line mid-task.

If they ask about sharing, printing or keeping the result, observe what they
actually do and note which action they choose. Do not call it a "switch pack"
before they use or ask for it; the success bar is whether they ask for it or
take the share/print action themselves.

### Fictional letter (use when needed)

```
BONITAS MEDICAL SCHEME
Option: BonStart Plus
Members: 2 adults, 1 child (age 8)
Total monthly contribution: R5 236,00
Renewal date: 1 January 2027
```

This matches a published table row so the test can finish even if the family
brought no letter. Record that a fictional letter was used.

## Privacy and POPIA rules for the facilitator

- The desk has no account, no phone number gate and no contact field on the
  renewal check. Contact is opt-in and unchecked by default everywhere else.
- Never type a participant's ID number, scheme membership number, medical
  condition or contact detail into any shared tool or note. Record only:
  household composition (counts, not ages unless needed for the check), scheme
  and plan name, monthly amount, timing and task observations.
- If a participant uses the photo or PDF letter reader, the file is read on
  their device and is not uploaded by the desk. Do not ask them to send the file
  to you.
- If a participant asks how to delete data or complain, point them to the
  privacy page linked in the footer and note the question verbatim. Do not
  promise a deletion mechanism the page does not have.
- Retain raw letters and recordings only as long as the consent form allows;
  destroy them after the notes are transcribed. Keep anonymised notes in the
  experiment folder, not in source control if they contain anything identifying.
- The `one-flow-gate` cannot pass until legal and POPIA review sign off this
  one flow and `NEXT_PUBLIC_CONTACT_EMAIL` is set in the deploy environment.

## Observation sheet (one row per participant)

Use participant codes P1 to P5 only.

| Field                                | P1  | P2  | P3  | P4  | P5  |
| ------------------------------------ | --- | --- | --- | --- | --- |
| Household adults / children          |     |     |     |     |     |
| Used own letter / fictional letter   |     |     |     |     |     |
| Phone / shared device                |     |     |     |     |     |
| Time from start to a priced result   |     |     |     |     |     |
| States 2027 monthly figure correctly |     |     |     |     |     |
| States annual cost correctly         |     |     |     |     |     |
| States the catch unprompted          |     |     |     |     |     |
| Says no switch cut-off was stated    |     |     |     |     |     |
| Asks for switch pack / copy / print  |     |     |     |     |     |
| Which action they chose              |     |     |     |     |     |
| Privacy or deletion question asked   |     |     |     |     |     |
| Where they got stuck                 |     |     |     |     |     |

### Comprehension prompts (after the task, unprompted answers first)

Ask one at a time, do not lead:

1. "In your own words, what will you pay a month in 2027, and over a year?"
2. "What is the catch on the plan you are on?"
3. "Is that 2027 figure a quote from the scheme, or something else?"
4. "What about the date you have to decide by - did the page tell you?"
5. "If you wanted to share this with your partner, what would you send?"

Record the participant's words verbatim next to the prompt. If they correct
themselves only after you point at the screen, count it as not unprompted.

## Scoring and verdict

- Pass bar: at least 4 of 5 state the 2027 increase, the annual cost and the
  catch unprompted; at least 3 of 5 ask for the switch pack.
- A participant who believes the page stated a switch cut-off date, that the
  table figure is a final quote, or that a phone number or account is required
  is a comprehension fail. Record the exact screen and words.
- Refresh the participant pool for any later test. These five do not count
  toward another experiment.
- By 2027-01-15, record `pass` or `kill` with a dated verdict in the
  experiments register. No verdict by the kill date means killed, never
  carried forward.
- By 2027-01-22, the `one-flow-gate` needs this protocol pass, legal and POPIA
  approval for the renewal flow, a live contact channel and a screen-reader
  pass before opening a capped medical-only beta. Other categories stay closed.

## Sample debrief notes (anonymised)

> P2 read the monthly figure aloud, then tapped the questions copy button
> without prompting and said "I will ask my scheme this one about the cut-off
> date." P2 could not say the annual cost until they read the line under the
> monthly figure; note whether that line is being seen.

Do not edit the page to fix a finding mid-test. Log it, finish the five
sessions, then change copy or layout and retest with fresh participants if
needed.
