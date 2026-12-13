# Network concierge protocol (off-product)

This is a facilitator protocol, run by a person outside the app. It tests
demand for hospital and provider network answers before any licensing
investment. It does not change the app: the in-app refusal card
("Hospital networks", src/lib/gate-card.ts) still refuses, figures stay at
zero on that turn, and IMPOSSIBLE.md #network-list stays blocked.

Source bet: plans/037 network concierge row (:100). Demand counting
support: `node scripts/network-demand.mjs` (counts only; see its header
for what stored turns can and cannot prove).

## Who and how many

- About 20 beta users who have already seen a medical plan comparison.
- The facilitator answers by hand, outside the product (for example by
  phone or message), only when a user asks which hospitals or providers
  their plan covers.
- No answer is built into the app by this protocol, and no hospital is
  named in the app as a result of it.

## Hard rules

- No answer without a citable document. Every answer must come only from
  the scheme's own PDF for that plan and year.
- Record, for every answer: scheme, plan, year, document title, and page.
  An answer that cannot point to a scheme, plan, year, document and page
  is not given; the facilitator says the document does not state it.
- No hospital naming in the app. The app keeps refusing network questions
  until a licensed, dated network feed exists (IMPOSSIBLE.md
  #network-list unlock conditions).
- Never invent a network, hospital, or inclusion. If the scheme PDF does
  not list it, the log records "not stated in source doc" and the user is
  told exactly that.

## Per-answer log

One row per network question handled. Keep the log externally, under
privacy review (see POPIA note below).

| Column            | Meaning                                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| date              | Date the question was asked (YYYY-MM-DD).                                                                                        |
| asked-unprompted  | Y if the user raised the network question themselves, N if the facilitator prompted it.                                          |
| plan shown        | Scheme and plan the answer was about, as shown to the user.                                                                      |
| source doc + page | Scheme PDF document title (with year) and the page the answer was read from.                                                     |
| satisfaction      | User satisfaction 1-5 after the answer (1 = dissatisfied, 5 = fully answered). Record only if the user gives it.                 |
| next step         | What the user was offered next (for example: check the scheme network list for the plan, or compare plans by premium and cover). |

The log holds no free-text health details beyond the plan shown. Do not
add diagnoses, conditions, doctors, hospitals the user mentioned, or
copied question text to the log.

## Kill bar and review date

By 2027-02-26, count the log rows:

- Continue only if at least 30% of beta users asked unprompted (`Y` in
  asked-unprompted), AND dissatisfaction with the in-app refusal is
  measurable (recorded satisfaction scores and next-step uptake in the
  log show users wanted more than the refusal gave them).
- Below that bar, no licensing investment this year: the concierge stops,
  the in-app refusal stays, and IMPOSSIBLE.md #network-list stays blocked.
- The facilitator records the counts (rows, unprompted share, mean
  satisfaction) with the log location, without copying question text into
  any report.

## POPIA note

- The log is personal information handling: keep it externally (outside
  the app store), access-limited, and covered by a privacy review before
  the first row is written.
- Minimum necessary only: date, asked-unprompted, plan shown, source
  doc + page, satisfaction, next step. No free-text health details beyond
  the plan shown, no copied messages, no health history.
- Store per privacy review instructions, limit retention to the bet
  window ending 2027-02-26 unless the review directs otherwise, and
  delete or anonymise the log when that retention ends.
- If a user volunteers health detail while asking, the facilitator does
  not log it and steers back to the plan-level question.

## Facilitator script (short form)

1. "I can check the scheme's own document for that plan and year. I will
   look it up by hand and tell you the document and page."
2. Open only that scheme's PDF for that plan and year. Find the network
   list or hospital section.
3. Answer only what the page states. Give scheme, plan, year, document
   title and page with the answer.
4. Log the row (including "not stated in source doc" when it is not
   stated), then offer the next step.
5. Remind the user the app itself cannot answer network questions yet and
   points them to the scheme network list for their plan.
