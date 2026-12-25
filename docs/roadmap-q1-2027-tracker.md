# Roadmap Q1 2027 tracker (plan 037)

- **Source plan:** `plans/037-roadmap-q1-2027.md` (DOING on this branch, 2026-12-13)
- **Branch:** `feat/roadmap-q1-2027-unlock` (created 2026-12-13 from `main` @ `626252f`)
- **Operator direction (2026-12-13):** "unlock everything in roadmap, implement all,
  deploy swarms, keep track."

## Interpretation of "unlock" — read this first

Plan 037 explicitly forbids three shortcuts (Boundaries, lines 137–144 and
Stream A lines 62–68):

1. Lifting the frozen surface before the Stream A launch-gate test passes
   **and** a decision-log entry is made in the same change.
2. Shipping any bet to public traffic before its test passes (flagged /
   capped cohort is the most a bet gets).
3. Naming a hospital/network without a licensed, dated feed row, or filling
   a rate row from extraction without the five provenance facts verified by
   a person.

This branch therefore "unlocks" implementation, not evidence. Decision log
2026-12-13 in `docs/PRODUCT_GOAL.md` records the operator direction and
states Stream A has **not** passed. The frozen tool/component lists are
unchanged: the fast path calls the same nine tools, kill switches reuse
`UnavailableCard`, and every prototype is app chrome behind build-time
`NEXT_PUBLIC_BET_*` flags (default off), so `pnpm check:freeze` holds
unmodified. Evidence items remain honestly blocked, never marked passed:

- 5-user comprehension test (`docs/USER_TESTING.md`, kill 2027-01-15)
- Legal/POPIA review; `NEXT_PUBLIC_CONTACT_EMAIL` set by the operator in the
  deploy env and verified on the built surfaces (health now reports
  `contactConfigured`)
- VoiceOver/TalkBack screen-reader runs on real devices
- WhatsApp Business/API approval and POPIA consent rails
- Licensed hospital-network feed procurement
- Per-row provenance sign-off on any extracted figures

## Streams

| Stream                                | Scope                                                                                  | Status                     | Evidence / notes                                                                                                                                                                                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A — Launch gate (wks 1–3)             | 5-user test, legal/POPIA, contact email, screen-reader, verdict                        | BLOCKED on humans          | Protocol ready; health reports `contactConfigured`; nothing code-built can pass it                                                                                                                                                                                |
| B — Deterministic fast path           | Structured intents → engines → builder, no model; journal segmented at builder primacy | BUILT, measured locally    | `src/lib/intent.ts` fail-closed parser + `src/lib/deterministic-model.ts`; corpus priced-complete 12/12 deterministic-complete (defined denominator, see Bets); local route test <2s; throttled-device median NOT measured                                        |
| C.1 — Photo intake                    | Photo front door, Wizard-of-Oz extraction                                              | PROTOTYPE BUILT (flag off) | `NEXT_PUBLIC_BET_PHOTO`: on-device select from `MEDICAL_PLANS` only, nothing uploaded; "Not in these tables" honest path. 10-user test pending                                                                                                                    |
| C.2 — WhatsApp loop                   | Share-text → `wa.me` deep link, no phone-number gate                                   | PROTOTYPE BUILT (flag off) | `NEXT_PUBLIC_BET_WHATSAPP`: `buildWhatsAppShareUrl` + `?plan=` landing fill (no auto-send). Combined `?q=` + `?plan=` links handled: only `q` is stripped by the question handler, an explicit `?q=` wins over `?plan=`. Business/API approval pending (operator) |
| C.3 — Voice intake EN/AF/Zu           | STT front-end over routing corpus                                                      | PROTOTYPE BUILT (flag off) | `NEXT_PUBLIC_BET_VOICE`: browser SpeechRecognition, en-ZA/af-ZA/zu-ZA, transcript appends only, never sends; unsupported browsers get no button. Device/coverage test pending                                                                                     |
| D — Verdicts + capped beta (wks 9–13) | Keep/kill review, capped beta on survivors                                             | PENDING evidence           | This tracker is the verdict record; no bet graduates without its test                                                                                                                                                                                             |

## Bets (kill dates from plan 037)

| Bet                                  | Test bar (short)                                                          | Kill date  | Status 2026-12-13                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lift the freeze (Stream A)           | USER_TESTING pass bar per category                                        | 2027-01-15 | BLOCKED — no test run; freeze unlifted for public traffic                                                                                                                                                                                                                                                                                                                                                                                  |
| Shortlist duel vs shelf              | ≥4/5 state duel catch; median decision time no worse                      | 2027-01-29 | Prototype built (`NEXT_PUBLIC_BET_DUEL`, Keep/Pass in `CompareSavedSheet`, verdict reuses snapshot fields only, never "winner"). 5-user test pending                                                                                                                                                                                                                                                                                       |
| Deterministic fast path              | ≥95% corpus without model; median <2s throttled                           | 2027-01-29 | Corpus: 12/12 priced-complete entries deterministic-complete (correct tool + validated args + verified built spec) under the definition in `tests/unit/routing-corpus.test.js` — small denominator, treat as pilot evidence. Timing harness (`pnpm timing:fast-path`) locally: journalled deterministic median 24ms (n=10, p95 85ms), wall median 42ms over 12 loopback asks; throttled-device median still operator-run                   |
| Option B Postgres vs single-instance | Load test at 3× forecast holds p95 + lock                                 | 2027-02-12 | Harness built (`pnpm load:test`): refuses any verdict without operator-pre-registered `--p95-ms`/`--forecast-rps`; latency mode verified against a stub; lock mode (`--lock-test`) PASSED locally 2026-12-13: two processes racing one confirm on a shared store returned the same single reference with exactly one bind event (one-host WAL, not multi-host serving). p95-at-forecast leg still needs operator bars (none exist in repo) |
| Network list: build vs refusal card  | Concierge for ~20 users; ≥30% ask unprompted + measurable dissatisfaction | 2027-02-26 | Protocol in `docs/network-concierge.md`. Demand signal: turns now journal a boolean `network` classification (no question text); `pnpm network:demand` counts it. Retrospective demand is indeterminate (no text stored) — never reported as 0%. External concierge logging pending                                                                                                                                                        |
| WhatsApp loop                        | ≥25% shares → recipient completes, no contact gate                        | 2027-02-26 | Prototype built (above); share test pending                                                                                                                                                                                                                                                                                                                                                                                                |
| Photo intake                         | ≥8/10 plans identified; faster than blank intake                          | 2027-03-12 | Prototype built (above); 10-user Wizard-of-Oz test pending                                                                                                                                                                                                                                                                                                                                                                                 |
| Voice intake EN/AF/Zu                | Completion ≥ text; routing within 5 pts of text                           | 2027-03-12 | Prototype built (above); STT coverage/completion test pending                                                                                                                                                                                                                                                                                                                                                                              |
| Cross-category rank                  | ≥4/5 state trade-off back correctly                                       | 2027-03-26 | Mock built (`NEXT_PUBLIC_BET_CROSS_CATEGORY`): echoes the stated objective and juxtaposes household parts verbatim with an explicit no-overall-rank line. No per-rand unit computed; non-goal stands until evidence                                                                                                                                                                                                                        |
| PDF extraction (2028 refresh)        | ≥99% field accuracy, every error caught by human                          | 2027-03-26 | Harness built (`pnpm pdf:extract`, uses `pdftotext` when present, never writes `src/lib/data/`); verified end-to-end on a generated sample (2 plan candidates). Accuracy against real scheme PDFs NOT measured (none in repo by design); human verification pending                                                                                                                                                                        |

## Shipping-safely machinery (plan 037, lines 107–116)

| #   | Item                                                                          | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Per-category kill switches → deterministic fallback                           | BUILT: `src/lib/kill-switch.ts`, env per request (`PAUSED_CATEGORIES`, `BUILDER_ONLY_CATEGORIES`). Paused (data breach) → digit-free `UnavailableCard`, prices nothing. Builder-only (grounding breach) → model may call tools; journal enforcement (CodeRabbit round): a priced turn verifies only when the built spec itself verifies, with no model-spec fallback, so it cannot lock otherwise. Displayed composition on model-path turns can still be the model's layout, but every figure remains grounding-traced to rate rows |
| 2   | Rolling 100-turn revert >5% auto-pause; zero locks from failed turns          | BUILT: journal-derived per-category rolling verdict (full window required), wired in the route (breach → builder-only) and in `pnpm ops:audit` (warning). Zero-locks invariant was already enforced at three layers and still holds. Local journal note: global rolling was 11% on 2026-12-13, but pre-change turns carry no category, so per-category windows fill only as new turns journal                                                                                                                                        |
| 3   | `pnpm check` unchanged as contract                                            | Held — see Verification on this branch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4   | Journal ratchet: failed/aborted turns → grounding fixtures                    | BUILT in part: aborted turns now record a failed TurnRecord (erasure-safe) instead of vanishing; `pnpm journal:fixtures` emits per-turn drafts (77 since builder primacy at first run); converted 2026-12-13 into `tests/unit/journal-ratchet.test.ts` (medical, card-limit, and the phone-insurance coverage gap, citing draft turn IDs as provenance). No auto-fixer writes tests (plan 022); retention prune unchanged, so re-run the draft export before rows age out                                                            |
| 5   | Human review reserved: figures/provenance, claim copy, freeze changes         | Process                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 6   | Launch gate not waivable (Stream A + contact email + SR pass + `/api/health`) | Health reports `contactConfigured`; gate remains BLOCKED on Stream A + operator email (see above)                                                                                                                                                                                                                                                                                                                                                                                                                                    |

Journal segmentation (Stream B.2): `pnpm signals` prints the blended rate,
the post-builder-primacy segment (cutoff pinned to commit `3550fd0`,
2026-12-08T22:20Z), and the rolling-100 rate. Blended 23.8% (90/378) at
branch creation; manage to the segmented number, not the blend.

## Swarm log

- 2026-12-13 — 4 read-only explore audits: Stream B fast path; Stream C bet
  assets; shipping-safety machinery; duel/Postgres/network/cross-category/PDF.
- 2026-12-13 — 3 implementation agents on disjoint files: Stream C front
  doors (bets.ts, IntentBar photo/voice, WhatsApp deep link + landing,
  Permissions-Policy flag relax); duel + cross-category mock; offline
  harnesses (load-test, pdf-extract, journal-fixtures, network-demand,
  network-concierge.md).
- 2026-12-13 — CodeRabbit review (8 findings): 6 verified valid and fixed
  (pause bypass on continuations, builder-only journal fallback, stale
  submitted values overriding corrections, tier loss on intake
  continuation, abort/reopen race, `?q=`/`?plan=` combined-link edge);
  2 refuted by code inspection (cross-category single-part rendering,
  duel flag read timing). Plus lock-test harness (PASS) and fast-path
  timing harness.
- 2026-12-13 — Main agent: kill switches, rolling verdicts, signal
  segmentation, intent parser + deterministic model, route wiring
  (paused/builder-only/deterministic precedence, no-key gate/fast turns,
  turn path/category/duration/network journalled), aborted-turn recording,
  AF ages extraction, corpus completeness gate, health `contactConfigured`,
  ops-audit rolling warning.

## 2026-12-23 — the renewal wedge (10x-cheaper rewrite)

Operator direction: build capacity is no longer the constraint; user attention
and accountable review are. So the queue is cut to one wedge and one register.

| Item                                        | What shipped                                                                                                                                                                                                                    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| January renewal check                       | `src/lib/renewal-check.ts` (pure, integer cents, reads only `MEDICAL_PLANS` and `householdPremiumCents`), `src/components/RenewalCheck.tsx`, `/renewal` page, sitemap entry, desk entry link in `src/components/EmptyState.tsx` | Every rand names its published 2027 table and source URL. Catch first. A stale card is refused (`status: "stale"`), never shown as 2027. A plan not in the tables gets `not-in-tables` plus the same-household table rows, never an invented increase. No switch cut-off date is stated because the tables hold none; the result asks the scheme. `tests/unit/renewal-check.test.ts`, `tests/unit/renewal-check-flow.test.tsx` |
| Switch pack, no account and no phone number | `renewalShareText` (catch first, source, questions, "not a quote") + copy button; `buildRenewalWhatsAppUrl` `wa.me` deep link behind `NEXT_PUBLIC_BET_WHATSAPP`                                                                 | Nothing uploaded, stored or emailed; the pack names no phone number and no quote id                                                                                                                                                                                                                                                                                                                                            |
| One live bet, not nine                      | `experiments/register.json` holds ten decisions with test, success bar, constraint class (`real` / `inherited` / `verification`), kill date and verdict; `scripts/experiment-check.mjs` is part of `pnpm check`                 | An open experiment past its kill date fails the build until a verdict is recorded, so "if there is no verdict by the kill date, it is killed" is executable. Postgres/multi-instance is already recorded as killed (no traffic forecast exists). Fixtures cover the predicates: `pnpm check:experiments`                                                                                                                       |

Decisions taken by this change, not by more planning:

- The whole-product launch gate is replaced in the register by `one-flow-gate`: legal/POPIA, contact channel, screen-reader pass and `/api/health` for the one flow being opened. Other categories stay closed.
- Nine bets are reduced to the renewal wedge plus the engineering checks it needs; duel, voice, cross-category, network feed and PDF extraction stay as register rows with their kill dates, not as build work.
- Postgres stays killed until a written traffic forecast exists.
- `pnpm check` stays the contract: the new check is the tenth script check and runs before Vitest.

## Verification

- `pnpm check` on this branch is the completion gate (see branch history);
  targeted suites: `kill-switch`, `intent`, `fast-path-route`,
  `routing-corpus`, `gate-card`, `generate-route`, `health`, `quote-text`,
  `stream-c-bets`, `duel`, `cross-category`, `ops-audit`.
- Each bet row above gets a dated verdict (pass/killed) with numbers; a bet
  with no verdict by its kill date is recorded as killed (plan 037).
- Remaining human evidence (Stream A test, legal review, screen-reader
  runs, throttled median, concierge log, scheme-PDF accuracy, operator
  load-test bars) is listed per row and is not claimed by this branch.
