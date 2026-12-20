# Stream A launch gate — status

The freeze in `PRODUCT_GOAL.md` stands: no public traffic until the items
below are done and a decision is recorded there. This file is the checklist
those items are tracked against; it records evidence, it does not clear the
gate.

## Evidence in hand (2026-12-20)

- `pnpm check` green: 66,704 script cases, 1,024 unit tests, including the
  grounding verifier over every displayed figure.
- `pnpm typecheck`, `lint` and `format:check` green.
- e2e desk + partner suites (37 tests) green; cross-browser Playwright
  matrix green for the previously failing groups (answer grammar at five
  widths, GP pilot, desk draft dismissal: 28/28 across chromium, firefox,
  webkit and mobile-chromium).
- `pnpm accessibility:audit`: 12/12 passes (landmarks, names, catch before
  hero price, focus visibility, intake labelling).
- 320px manual QA of the intelligent-UI surfaces (budget marker bar, GP
  term/visit chips, before-you-choose checklist): no horizontal overflow,
  targets at 44px, catch still leads.

## Human-owned, still outstanding

1. **Comprehension study.** Run `docs/USER_TESTING.md` unchanged with five
   participants; log outcomes against its pass bar. A fail pauses the
   affected category until corrected and retested.
2. **Legal / POPIA review.** Source and licence check for the rate tables,
   retention periods, the public contact email in the built deployment, and
   optional unchecked callback consent naming the provider; comparisons
   must remain usable without contact.
3. **Device trials** (`plans/040`, section 5): low-end Android and iOS
   Safari, hardware keyboard where available, VoiceOver and TalkBack
   through shortlist and receipt, rotation, installed launch.
4. **Staging rehearsal** with the intended storage topology, plus a
   rollback rehearsal against a copy of the store.
5. **Bandwidth measurement** against the previous build on the same device
   and network profile (five cold and five warm trials; investigate a
   median slowdown above 10%).

## Recording the decision

When 1–5 are done, record the launch decision, evidence, outstanding risks,
owner and rollback target in the decision log in `PRODUCT_GOAL.md`, and
release only the approved scope. Pause the affected flow immediately for a
misleading amount, a missing catch, an unintended disclosure, or a failed
evidence check.
