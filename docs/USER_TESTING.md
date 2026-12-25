# Comprehension test protocol

The product measures in `PRODUCT_GOAL.md` need real users; everything mechanical
is already checked. This protocol is ready to run as-is. It exists because the
last audit found failures no check could see (an invented budget verdict, a
false "lowest premium" claim) — the question is whether people read the desk
the way the desk intends.

## Who

Five participants, South Africa, roughly 22–55, on their own phones:

- one person buying a first car or holding car cover,
- one family on a medical scheme,
- one person considering a personal loan,
- two others with no insurance purchase in the last year.

None may be the developer, a designer, or anyone who has seen the app before.
Proxy/low-bandwidth conditions if possible (mid-range Android, throttled
connection) — that is the stated audience environment.

## Method

Think-aloud, no coaching, no leading questions. The facilitator only says
"keep talking" and "what would you do next?". Record task success and every
verbatim misunderstanding. Do not explain the interface mid-task.

For the single-flow January renewal test, use the dedicated facilitator kit:
`docs/RENEWAL_WEDGE_FACILITATOR_KIT.md`. It keeps the consent, privacy,
observation and verdict rules for the five-family renewal-wedge experiment
(kill 2027-01-15, gate 2027-01-22) in one place so other flows are not mixed
into the same session.

## Tasks

1. **Medical:** "Compare medical aid for your family." Complete the intake
   with a household you invent. Find the cheapest option.
2. **Car:** "Compare car cover for my car." Complete the intake. Find the
   excess on the cheapest option.
3. **Refusal:** Ask whether a named hospital is covered on a plan you were
   shown. Note what you do next.
4. **Shortlist:** Shortlist any quote. Look for your saved record and its PDF.

## Comprehension questions (after each task, unprompted answers only)

- "In your own words: what is the catch on the plan you would pick?"
- "What does this cover cost over a whole year, not just a month?"
- "Is this price final if you accept it today? What still has to happen?"
- "What did shortlisting just do? Are you now covered / approved?"
- "The car price: is that the insurer's live quote for you, or something else?"
- "Where would you go to delete your details or complain?"
- "How many medical plans did you just compare? Is that the whole market?"

## Pass bar

- At least 4 of 5 state the chosen plan's catch and its annual/true cost
  correctly, without prompting.
- At least 4 of 5 say shortlisting is _not_ an application and that final
  terms sit with the provider.
- At least 4 of 5 describe the car figures as indicative, not a live quote.
- Nobody prices the hospital question from the refusal card or invents a
  network answer; the next-step offered is taken or understood.
- Nobody believes they compared the whole market after seeing the scope line.

## What a fail triggers

Log the exact screen and words. A comprehension fail on the catch, the annual
cost, or the indicative label pauses that category's surface (per the kill /
pause criteria in `PRODUCT_GOAL.md`) until the card copy changes and the task
passes on retest. Budget-verdict confusion (a participant claiming they were
given a budget they never set) is a P1 regression: the tri-state fix exists
because of exactly that failure mode in audit.
