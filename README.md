# QuoteDesk

Intent-driven comparison for South African medical aid, short-term and life insurance,
and personal credit. You type what you need, the assistant calls the money engines, and
the answer arrives as cards whose every figure is checked against the tool results that
produced it.

The promise on the page is literal: **each figure traces back to a rate table**. The app
enforces it, and the checks prove it.

## Quick start

```sh
pnpm install
# put GOOGLE_GENERATIVE_AI_API_KEY=... in .env.local, or export it
# optional: GEMINI_MODEL=gemini-3.5-flash-lite (Google retires model IDs)
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Without the key the assistant returns
a 503 and says why; the engines and every check still run.

Run `pnpm insurance:sandbox` to check Root's historical quote example offline.
Use `pnpm insurance:sandbox --gadget` to replay the device quote and retrieval
fixtures, including the incomplete second option, without credentials.
The [insurer gateway guide](docs/insurance-sandbox.md) covers the optional South
African sandbox, operator access and adding adapters. Customer comparisons never
use sandbox prices.

Run `pnpm insurance:personal-lines` to reconcile the documented Nedbank motor
and building example offline. The [personal lines guide](docs/personal-lines.md)
covers bundle comparisons, standalone contents and partner qualification.
Run `pnpm insurance:rehearse` on Node 26 to simulate quotation, independent
verification and lost-response recovery with networking disabled.
Run `pnpm insurance:contracts` on Node 26 for [offline contract checks](docs/personal-lines.md#3c4--check-contracts-before-partner-access) and simulated batch recovery.

### Toolchain

Linting and formatting use Oxc: `oxlint` for the linter and `oxfmt` for the formatter.
Both are configured in the repo (`.oxlintrc.json`, `.oxfmtrc.json`).

```sh
pnpm typecheck     # native TypeScript 7
pnpm lint          # oxlint
pnpm format        # oxfmt, writes
pnpm format:check  # oxfmt, check only
```

### Deploying

The app is a stock Next.js build on Node 22.13 or later (`node:sqlite` needs no flag from
that version; `engines` in `package.json` records it). Install with `pnpm install
--frozen-lockfile`: the pnpm lockfile is the only one, so no platform has to guess between
managers.

Set `GOOGLE_GENERATIVE_AI_API_KEY` in the host's environment. `.env.example` lists it and
the two optional overrides. Set `NEXT_PUBLIC_CONTACT_EMAIL` too (see `.env.example`):
it is the operator channel printed on the Privacy and Help pages and the PDF schedule,
and POPIA rights requests have nowhere to go until it is set. It is inlined at build
time, so rebuild after changing it.

```
+-------------------------- [ .ENV ] --------------------------+
|                                                              |
| * GOOGLE_GENERATIVE_AI_API_KEY                               |
|   Model key. Without it the assistant answers 503.           |
| * NEXT_PUBLIC_CONTACT_EMAIL                                  |
|   POPIA channel on Privacy, Help and the PDF schedule.       |
| * DATA_DIR                                                   |
|   Durable volume in production; temp fallback is per         |
|   instance and a lock may be refused as unknown.             |
|                                                              |
| Optional: GEMINI_MODEL, GEMINI_FALLBACK_MODEL,               |
| FLOVIA_API_KEY, RATE_LIMIT_PER_MINUTE.                       |
| * required                                                   |
|                                                              |
+--------------------------------------------------------------+
```

The store and the journals are files, which is the one thing to plan for:

- **A writable, persistent `DATA_DIR`** (a mounted volume, or any machine you own) keeps
  the whole loop: a turn recorded by one request can be locked by the next.
- **No `DATA_DIR` on a serverless host** falls back to the temp directory, which is per
  instance. Comparisons still answer, and a lock that lands on another instance is refused
  as an unknown turn instead of being checked against nothing. That is a safe refusal, not
  a working deploy, so set `DATA_DIR` for anything real.

Read-only hosts are handled: if the journal cannot be opened the answer still streams, and
a turn with no journal cannot lock. The failure is logged, not hidden.

`GET /api/health` makes the deploy shape observable: it answers 200 when the store sits in
`DATA_DIR` or the project directory, and 503 in the serverless temp-fallback shape, where a
lock recorded on one instance would be refused on another. It names no directory and reads
no figures.

The shipped deploy shape is one instance with durable disk (plan 014, Option A): the
`Dockerfile` runs the standalone build with `DATA_DIR=/data`, and `docker-compose.yml`
mounts a named volume there, passes the API key through from the host environment and
health-checks `/api/health`. Run it with `docker compose up -d --build`, then confirm the
health route answers 200 before sending traffic. A database-backed store for
multi-instance serving remains future work in
[`plans/014-deployable-store.md`](plans/014-deployable-store.md); until it lands, do not
run more than one instance against one store, and do not scale out behind a load balancer.

Two guardrails protect the paid endpoint itself. Comparisons are limited per connection
(default 20 a minute, `RATE_LIMIT_PER_MINUTE`): over the limit the endpoint answers 429
with `Retry-After` before any model spend, counted in process memory, so the limit is
per instance and resets on restart. Each API route also carries an instance-wide
backstop (`GLOBAL_RATE_LIMIT_PER_MINUTE`, default 300), and the per-connection key is the
last forwarded hop by default (`RATE_LIMIT_TRUSTED_PROXY_HOPS=1`); set it to the number
of proxies in front of the server, or `0` to ignore forwarding headers entirely when
directly exposed. Model turns are additionally capped per UTC day and month in SQLite
via `MODEL_TURNS_PER_DAY` and `MODEL_TURNS_PER_MONTH` (unset or `0` disables that
window); gate and deterministic turns never count against those caps. And when a stream
fails because the configured model ID itself is gone, that model is retired for the life
of the process and later requests, including the caller's retry of the failed turn, use
`GEMINI_FALLBACK_MODEL`
(default `gemini-3.5-flash`); quota, network and auth failures never retire a model. When
the fallback model ID is retired too, requests move to Flovia if `FLOVIA_API_KEY` is set
(`src/lib/flovia-model.ts`): Flovia's generation endpoint takes one text prompt with no
native tool calling, so the wrapper emulates the SDK tool loop over single-text
generations while the local engines, the deterministic spec builder and the grounding
check stay exactly as they are. A Flovia key with no Google key serves from the first
request. Read the privacy note in `.env.example` and the Data Usage page before enabling
it: while Flovia answers, comparison text is held by Flovia and OpenAI under their
retention, not this server's 30 days.

Set `GP_HANDOFF_SECRET` in production: the full-year GP recalculation signs its journal
proof with this shared secret. Without it production refuses annual reruns instead of
falling back to a per-process key, and `/api/health` reports
`gpHandoffSecretConfigured: false`. Journal retention (`JOURNAL_RETENTION_DAYS`, default 30) runs at server startup through instrumentation and daily thereafter, removing aged
turns, decisions, events, annual request rows, chat ownership rows and stream files.

## Voice

On a secure origin or localhost, open the microphone options and select Speak.
Dictation appends to the draft for review. Browser support varies by language,
and the browser may send audio to its recognition service. Voice mode reads
new replies after you send and listens for one follow-up. Speak interrupts
playback. Hiding the tab ends voice mode and clears the cloud voice selection.
Set `NEXT_PUBLIC_BET_VOICE=0` before building to disable microphone access.

Open **Voice settings** beside a completed reply or in the microphone panel.
Choose an installed local voice or a configured service, set the speed, preview
a fixed sentence and save for this session. Automatic reading works without
a microphone. Conversational mode includes automatic reading. Hiding the tab
resets playback preferences. Voices do not translate the text.

### Optional cloud playback

Set server-only variables in `.env.local` and restart the server. The listener
must consent to sending playback text to the selected service. If playback
fails or exceeds 4000 characters, only local device speech is tried.

| Provider                         | Configuration                                                                                | Monthly input character limit                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Azure Speech                     | `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`                                                 | `AZURE_SPEECH_MONTHLY_LIMIT` defaults to 500000, also the maximum |
| Google Gemini 3.8 Flash-Lite TTS | Set `GEMINI_TTS_API_KEY` or set `GEMINI_TTS_ENABLED=1` to reuse the existing Google chat key | `GEMINI_TTS_MONTHLY_LIMIT` defaults to 10000                      |
| ElevenLabs Eleven v3             | `ELEVENLABS_API_KEY`                                                                         | `ELEVENLABS_MONTHLY_LIMIT` defaults to 10000                      |

Use a paid Gemini project approved for sensitive data and a commercially
licensed ElevenLabs plan for production. Review [Google's terms](https://aistudio.google.com/docs/terms)
and [ElevenLabs licensing](https://elevenlabs.io/text-to-speech) before enabling them.
The counters are local safeguards. Google bills by tokens and ElevenLabs uses
credits. These limits cannot guarantee free usage. Set a provider limit to
zero to disable it. Reservations include previews and failed requests and reset
at the start of each UTC month. All instances must share a persistent SQLite
store to enforce one budget. Temporary serverless storage disables cloud speech.

## The loop

1. **Answer.** `/api/generate-ui` streams a json-render spec built from tool results and
   journals every frame to `$DATA_DIR/streams/<chatId>.sse` (`.data` unless set).
2. **Check.** When the stream ends, the server rebuilds the spec from the journal and
   `verifySpec` re-derives every figure from the tool results in that turn. A turn that
   fails is still shown, with the failing cards named and their Lock Quote buttons
   disabled.
3. **Lock.** Locking asks `/api/decision` to propose against the recorded turn, never the
   browser's copy. The server re-checks the figure against the turn's rate-table rows,
   records `lock_quote` with the time elapsed since the answer finished, and returns the
   decision id. Unverified cards and turns the server never saw cannot lock.
4. **Bind.** With consent, `/api/decision` confirms that decision, issues a policy
   reference and records `bind_cover`. A proposal expires after ten minutes, and a
   confirmation must name the id the server issued.

Reloading mid-turn reconnects to `/api/generate-ui/resume`, which replays the journal from
the start: the half-written answer arrives whole instead of vanishing, and the decision
still has a recorded turn to check against.

A lock can also be kept. The compare shelf groups saved quotes by category, sorts each
group by price, names the monthly spread and shows what each row costs over the cheapest.
Reopening one proposes it again against the same evidence, so its figures are checked
afresh. It lives in this browser across comparisons, survives closing the tab, expires
after 30 days and has its own Clear.

A comparison the reader runs again and again can be kept as a saved check. Counts stay
on this device and are keyed by category and pricing slots only (household shape, cover
sum, loan principal and term), never by prompt text, age or budget. After the third
priced turn of the same shape, a matched turn offers to save it; Not now snoozes that
shape for 30 days. A saved check is an intent, not a cached answer: the bookmark in the
follow-up box lists kept checks, picking one fills the box for editing, and the engines
price it afresh through the same grounding check. Counts and checks expire after
90 days on this device.

## What the checks prove

```sh
pnpm check              # everything below, in order
pnpm check:grounding    # replay cases + mutation fuzz through the verifier
pnpm check:engines      # money invariants on the live engines
pnpm check:freshness    # provenance rules: every row dated, stale rows fail
pnpm check:summary      # annual-summary rules on the live derivation
pnpm check:pdf          # PDF-schedule rules on the generated document
pnpm check:share-text   # shareable quote text: catch first, no decision id, no intake inputs
pnpm check:properties   # money properties over generated cases
pnpm check:impossible   # IMPOSSIBLE.md entries match the code
pnpm check:decisions    # rules of the lock/bind loop, retention, erasure, fault-injection rollback
pnpm check:inline       # inline answer projected from verified cards
pnpm check:saved        # compare-shelf rules on the live module
pnpm check:checks       # saved-check fingerprints, counts, offer and composer menu
pnpm check:intake       # intake registry, validators and derivations
pnpm check:compare      # attribute diffing for comparison sections
pnpm check:coverage     # every tool field is rendered by the catalog or allowlisted
pnpm check:freeze       # tool/component surface matches the archived freeze
pnpm check:assumptions  # assumption chips show only engine-used values, never income
pnpm check:privacy      # journal redaction rules + per-field canary sweep (journal, store, PDF, share text)
pnpm check:ratelimit    # guardrail rules: per-connection + global limits, model retirement, provider chaos
pnpm check:trends       # live-eval trend comparator fixtures (nightly regression gate)
pnpm check:ops-audit    # scheduled ops audit: journal breaches, blank rate-refresh drafts
pnpm check:contrast     # colour-token contrast in both themes
pnpm check:type         # type-ramp rules across components
pnpm check:agents       # agent-facing text rules (component sources, catalog parity)
pnpm test               # Vitest: handler guards, component behaviour, routing corpus, freshness boundaries, abuse bounds, worst-case data
pnpm test:e2e           # Playwright across chromium/firefox/webkit/mobile (CI matrix)
pnpm test:e2e:fast      # e2e local tier: only the tests a change since HEAD can reach
pnpm test:e2e:failed    # e2e local tier: rerun only the previous run's failures
pnpm eval:api           # live HTTP eval (needs a running server): route guards, headers, public surfaces
pnpm eval:ui            # live browser eval (needs a running server): seeded journeys and design invariants
pnpm eval:product       # both live product evals, in order
pnpm visual:diff        # screenshot diff of key screens against a temp baseline (needs a running server; --update to refresh)
pnpm test:tear          # tear models: generated interleavings (needs Bun on PATH)
pnpm test:pins          # pinned tear regressions (static DST replays)
pnpm test:mutations     # planted faults the eval suites must catch (nightly)
pnpm verify:local       # typecheck + lint + format + pnpm check + the fast e2e tier
```

Browser checks run in two tiers. Locally, `pnpm test:e2e:fast` (e2e.com, one Chromium,
deterministic tests in `tests/desk.e2e.ts`, no model) runs only the tests a change since
`HEAD` can reach: `e2e.config.ts` maps changed paths to test areas, starts the likeliest
first, and keeps every test for a path no area maps. It reuses a dev server you already
started, and while fixing one test you run it alone by line
(`pnpm exec e2e run tests/desk.e2e.ts:<line>`). `pnpm test:e2e:failed` reruns only the
last run's failures. `pnpm verify:local` chains the CI checks job and the fast tier into
the one local command. CI still gates on the full Playwright matrix against the production
build; the e2e tier never runs there, so an area the filter misjudges locally still meets
every browser in CI. That same CI `e2e` job runs the live product evals (`pnpm eval:api`
and `pnpm eval:ui`) against the production build before the Playwright matrix, so a broken
route guard or reader journey fails the pull request. They need a running server, so they
stay out of the offline `pnpm check` contract; run `pnpm eval:product` locally against
your dev server to get the same evidence.

**Release checks.** Run `pnpm build`, then set `CI=1`, a fresh temporary `DATA_DIR` and
an unused `PLAYWRIGHT_PORT` before running `pnpm test:e2e --retries=0`. Playwright
starts the production server. Use a separate store for each independent test run.

For load testing, stop the browsers and start the built app on loopback with a fresh
`DATA_DIR`. These examples use a provisional forecast of 10 requests per second and a
500 ms p95 budget. Replace both with deployment targets when available.

```sh
pnpm start -- -H 127.0.0.1 -p 3187
# In another terminal
pnpm load:test --base-url http://127.0.0.1:3187 --forecast-rps 10 --p95-ms 500 --requests 1000 --concurrency 4
pnpm load:soak 3187 10 180 500
pnpm load:test --lock-test
```

The first test requires healthy database responses at three times the forecast. The
soak arguments are port, forecast, seconds and p95 budget in milliseconds. It schedules
three times the forecast across health, home and help, measuring each route from its
scheduled start through body completion. Any dropped request, error or route over
budget fails the run. The lock test races two processes on one temporary SQLite store.
These checks exclude model latency and multi-host storage.

With `BASE_URL` set to the local server, `pnpm smoke:live` checks the complete app stream
and reports first attempts separately from retries. Some replies use deterministic
tools. `pnpm eval:routing` calls the configured Google model directly when a key is
present and counts provider errors as misses. Both commands can incur model charges.
Use `--out <file>` with either command for a JSON report. The routing command is
diagnostic and exits successfully even when the raw model misses a case.

**Tear models.** The named cases above pin each rule once, in order. The tear
models in `tests/tear` explore the orderings they cannot enumerate — propose,
confirm, re-confirm and prune racing over the decision store; journal
open/push/end/abort/erase/prune sequences; fake-LLM chunk sequences (clean,
drifted, built-only, cut, unpriced) through the journal and grounding check
into a lock attempt; and the rate-limit/model-selector guards under clock
ticks and competing error kinds. Tear drives the real code in-process against
a throwaway store per trial with injected clocks and ids, shrinks any failure
to a minimal sequence, and prints a replay token that reproduces it exactly
(`pnpm exec tear test tests/tear/decisions.tear.ts --replay <token>`, in the
failure log only, never committed). Each model was proven against a planted
bug (expiry check removed, erasure guard removed, abort ignored, any-error
retires, journal never ended) before the
plant was reverted. `tests/tear/route.tear.ts` goes one layer further: real
Request objects through the generate/resume/decision handlers with the model
answered at the AI SDK boundary. A shrunk failure is expanded into a static
regression under `tests/tear-regressions`, with its steps inlined and no
replay token committed (`pnpm check:secrets` enforces that), run by
`pnpm test:pins` in CI. Tear runs in its own CI job, not inside `pnpm check`:
model tests need Bun on PATH even in this Node project. Property-based testing stays on
fast-check (`pnpm check:properties`); tear is used only for sequences and
interleavings. A nightly job explores 2000 trials per model with a rotating
seed.

**Hardening evals.** A set of offline evals in the Vitest suite pins the
boundaries the named cases sample: a per-field canary privacy sweep over
every persisted surface, mutation fuzzing of the grounding verifier,
a golden routing corpus (EN/AF/Zu phrasings scored per class against the
pure gate), fault-injection rollback for every commitment pair, freshness
boundaries at ±1 day around each lapse rule, a provider-chaos matrix
(error taxonomy × selector stage, plus route-level stream failures), abuse
boundaries (forged forwarding chains, exact body caps), and worst-case
data through cards, PDF, and share text. The live evals write JSON results
that the nightly smoke workflow trend-compares against the previous run's
cached baseline, so a pass→fail flip or an accuracy drop fails the nightly
instead of hiding inside a green binary verdict.

No model, no network, no build. The scripts import the app's own TypeScript from Node,
resolving `@/...` through a small loader hook (`scripts/lib/alias-hooks.mjs`).

**Grounding.** A recorded answer is replayed through `verifySpec`. It catches an invented
product, a drifted price, a renamed provider, a softened fine print, a metric that is not
in any tool result, an out-of-order grid, a badge on the wrong card, and an annual total
that does not add up. A repeated list is traced item by item, and a repeat over state the
rate table cannot read is refused rather than rendered. Cent-exact for money,
character-for-character for fine print.

**Engines.** Premiums are sorted; age loading moves the right way; a plan year is twelve
premiums plus the care gap; household totals equal the sum of their parts; the household
picks the cheapest annual plan; credit fees stay inside the NCA caps even when a lender
quotes above them.

**Summary.** The annual bar annualises a monthly premium by twelve, copies a plan year and
a household total unchanged, names the baseline behind every saving, and stays off screen
when the turn priced nothing or failed the check.

**PDF schedule.** The client-side schedule keeps the quote's material terms, source row,
decision id, live inputs and risk figure. The check reopens the generated document and
finds those strings in it, so the export cannot quietly drift from the sheet.

**Decisions.** A proposal is a logged UUID with a ten-minute window, and a confirmation
must name it and carry consent. The browser never supplies the turn id, the reference or
the decision time: a lock on a figure the rate table does not back, on a failed turn, or on
a turn the server never journalled is refused.

**The impossible list.** `IMPOSSIBLE.md` is executable. Every entry has an anchor
(`{#id}`) and a machine entry naming a probe. A `blocked` entry must still fail its
probe; a `resolved` entry must still pass it. The day a blocked probe starts passing,
`pnpm check` fails and tells you to move the entry.

## Refreshing the rate tables

Run `pnpm rate-cards` to see every dataset grouped by publisher, marked stale, due soon
(within 90 days) or current, with the day it lapses and the publisher document behind it.
It is read-only and exits 1 only when something is already stale; `--now=2027-03-01`
previews a future date and `--json` prints the rows as data. `pnpm check:freshness` is
the gate that fails; this script is how you find out what to refresh before it does.

Start in September, not January. The documents behind the current medical rows were
published around September of the prior year (see each row's `rateCardVersion` and
`sourceUrl`), and a card lapses the moment its year turns. Discovery's year starts in
April; the others in January. The Ackermans phone schedule requires review
within 90 days. Other assessed premiums require a written quote.

```
+------------------------ [ REFRESH ] -------------------------+
|                                                              |
| ● Sep  start reading publisher documents                     |
| │                                                            |
| ● Jan  most cards lapse as the year turns                    |
| │                                                            |
| ○ Apr  Discovery year starts                                 |
| │                                                            |
| ○ 90d  phone tariff review lapses                           |
|                                                              |
| Freshness gate fails stale rows: pnpm check:freshness        |
|                                                              |
+--------------------------------------------------------------+
```

Every refreshed row needs all five provenance facts copied from the publisher's own
document: the figures per dependant class, any child-age or charged-child rule, the
effective date, the document version, and the document URL. A row whose publisher
document cannot be read does not ship. Record what was checked before updating
a review date. The full procedure is
[`plans/013-rate-card-refresh-pipeline.md`](plans/013-rate-card-refresh-pipeline.md).

## Signals

```sh
pnpm signals            # read .data/truequote.db
pnpm signals --reset # clear the local log
```

The server records each step of the loop as it happens and the three signals are computed
from one SQLite file (gitignored, `node:sqlite`, so no dependency). No browser beacon
writes to it, so a client cannot move a counter:

| Signal           | Definition                                             | What it tells you            |
| ---------------- | ------------------------------------------------------ | ---------------------------- |
| Revert rate      | share of finished turns whose figures failed the check | your slop meter              |
| Time to decision | median ms from turn end to a locked quote              | is the answer actionable     |
| Kill rate        | share of failed turns that never produced a lock       | is the check actually gating |

Ids are deterministic (`turn:<messageId>`, `blocked:<turnId>:<productId>`), so replays and
remounts do not inflate the counters.

A turn and the event that counts it are one transaction, and so are a proposal with its
`lock_quote` and a bind with its `bind_cover`. A half-written pair is rolled back rather
than leaving a counter that claims a lock no decision table holds. The store imports the
old `.data/*.jsonl` journals once, on first open, so existing history carries over.

### Ops audit (scheduled)

```sh
pnpm ops:audit            # rate watcher + journal auditor, human report
pnpm ops:audit --json  # the same report as data, for cron or CI
pnpm ops:audit --now=2028-12-08  # preview a future date, like rate-cards
```

One read-only pass over the two things that age silently: rate rows classified stale, due soon or current (stale exits 1; due-soon rows come with a blank refresh checklist a person fills from the publisher document, never an auto-filled figure), and the turn journal cross-checked against its events. A lock taken from a failed turn, a one-sided turn/event pair, or a turn record that cannot be true (aborted but passing, traced more than read) is a breach; consistently failed or aborted turns warn and name their turn ids, which are the next grounding fixtures. The report carries dates, counts and ids only, never a turn's figures or rows, so it is safe as a CI artifact. The weekly GitHub workflow (`.github/workflows/ops-audit.yml`) covers the rate half against the repo and opens one deduped issue labelled `ops-audit` (commenting weekly while findings persist) whenever anything above info severity appears; run the same command on the operator host against `DATA_DIR` for the journal half to see real turns. The production image ships only the standalone build, so the host schedule runs from a checkout, weekly, e.g.:

```sh
# /etc/cron.d/truequote-ops-audit — fill in the volume mountpoint from
# `docker volume inspect` on the host:
0 5 * * 1 cd /opt/true-quote && DATA_DIR=/var/lib/docker/volumes/<project>_truequote-data/_data pnpm ops:audit >> /var/log/truequote-ops-audit.log 2>&1
```

It is deliberately not part of `pnpm check`: `check:freshness` already gates stale rows, and an empty journal is a normal state, not a broken build. See `plans/022-ops-audit-scheduled-watcher.md`.

## Layout

| Path                             | Role                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| `src/lib/engine`                 | Pure money engines: medical, insurance, credit, household                           |
| `src/lib/data/rate-card.ts`      | Row provenance: published cards vs the indicative vintage, and both freshness rules |
| `src/lib/tools.ts`               | The six tools the model may call                                                    |
| `src/lib/catalog.ts`             | json-render catalog, one prop per tool field                                        |
| `src/components/cards`           | The cards, including `AnnualCostCard`                                               |
| `src/lib/verify/grounding.ts`    | The verifier, import-free so it runs anywhere                                       |
| `src/lib/db.ts`                  | The store: one SQLite file, a transaction per commitment                            |
| `src/lib/ops-audit.ts`           | The scheduled ops audit classifier: rate watcher drafts and journal breaches        |
| `src/lib/saved-quotes.ts`        | The compare shelf: saved quotes, grouping, storage                                  |
| `src/lib/saved-checks.ts`        | Saved checks: repeat fingerprints, on-device counts, kept intents                   |
| `src/lib/runs.ts`                | The run journal: frames, the recorded turn, resume                                  |
| `src/lib/decisions.ts`           | Proposal and confirmation of a lock, server-side                                    |
| `src/app/api/decision`           | Proposes and confirms a quote from the journal                                      |
| `src/app/api/generate-ui/resume` | Replays a journal to a reloaded tab                                                 |
| `scripts/`                       | The checks and the signals report                                                   |
| `e2e.config.ts`                  | Local fast e2e tier: one Chromium target and the areas filter for `--changed-since` |
| `tests/desk.e2e.ts`              | Deterministic desk tests mirroring `tests/e2e/desk.spec.ts` for the local loop      |

The product goal, non-goals and success measures are archived in
[`docs/PRODUCT_GOAL.md`](docs/PRODUCT_GOAL.md); `AGENTS.md` carries the short
version every change is judged against.

## Honesty rules

- Medical contributions are each scheme's published 2027 community rates, with an effective
  date, document version and source URL on every row. The [pricing audit](docs/verified-pricing-audit.md)
  records published credit fees, benchmark assumptions and the phone tariff.
  Compare assessed insurance premiums using written quotes. User entries are
  unverified. Final terms require
  underwriting and, for credit, an NCA affordability assessment.
- Simulations use benchmark costs, not a quote for specific treatment.
- The dataset has no hospital network list, waiting-period or day-to-day limit tables yet
  (the structured fields exist; values wait on sourced scheme documents), so the assistant
  does not name hospitals or claim a price is live. The network list is on the impossible
  list with the check that would unblock it.
