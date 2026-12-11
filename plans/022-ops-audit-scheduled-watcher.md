# 022 — Ops audit: scheduled rate watcher and journal auditor

- **Status**: DONE (2026-12-11) — `src/lib/ops-audit.ts` classifies rate rows and the turn journal into one report; `scripts/ops-audit.mjs` (`pnpm ops:audit`) gathers them read-only; `.github/workflows/ops-audit.yml` runs it weekly against the repo. Inspired by Uber's Vibe platform post (2026-12-10): scheduled refreshes replacing manual live checks, and a second pass auditing the first system's output. The product surface is untouched: no new tool, no new component, the frozen list in `docs/PRODUCT_GOAL.md` unchanged.
- **Severity**: MEDIUM (the failure it prevents is a calendar failure, but it arrives on a known date)
- **Category**: Data operations / observability
- **Estimated scope**: 1 classification module, 1 CLI script, 1 test suite, 1 scheduled workflow, docs. No schema change, no new dependency (`ALLOWED_PACKAGES` in `scripts/agent-text-check.mjs` untouched).

## Problem

Two clocks run without anyone watching:

- **Rate tables lapse on dates, not on demand.** Plan 013 shipped `pnpm rate-cards` and the runbook, but the script only speaks when a person remembers to run it. The next dates are known: the 2028 medical refresh starts September 2027, and the Dec 2026 indicative vintage lapses 2029-01-01. `pnpm check:freshness` fails the day a row goes stale, which is the latest possible moment to learn about it.
- **Failed turns are counted, not investigated.** `pnpm signals` reports the revert rate, time to decision and kill rate from the event log, but nothing names _which_ turns failed the grounding check, whether a lock ever came from one, or whether streams are truncating. Harness-audit's monitor signal ("truncated streams in the run journals reopen the budget question") had no watcher either.

Uber's Vibe post describes the same progression at platform scale: live queries that timed out became a caching primitive, then scheduled pipelines; and a support bot got a second agent auditing its answers for unresolved problems and tool failures. QuoteDesk needs the small version: scheduled detection, and an audit pass over its own journal.

## Target

One read-only command, `pnpm ops:audit`, that an operator or a scheduler runs and trusts:

1. **Rate watcher.** Every dataset classified stale, due soon or current (the rules stay owned by `src/lib/data/rate-card.ts` via `collectRows` in `scripts/rate-cards.mjs`). Stale is a breach; due soon warns. Each lapsing dataset gets a **blank draft checklist**: the five provenance fields a person copies from the publisher document for published rows, or the revalidation note fields for indicative rows. No figure appears in a draft.
2. **Journal auditor.** Turn records and events cross-checked the way the store commits them (`src/lib/runs.ts`): a turn and its `turn_end` event are one transaction, so a one-sided pair or a disagreeing field is a breach. Internal impossibilities breach too: aborted-but-passing, failed-without-errors, passing-with-errors, traced more than read. A lock from a failed turn breaches and names the turn. Consistent failed and aborted turns warn and list their ids (capped), because those ids are the next grounding fixtures.
3. **Privacy by shape.** The report carries dates, counts, labels, public source URLs and turn ids. It never carries a turn's rows, figures or chat content, so it is safe as a CI artifact and safe to paste into an issue. There is still no analytics tracker and no client beacon; the auditor reads the server's own log.
4. **Exit semantics a scheduler can use.** Exit 1 on any breach, 0 otherwise, 2 on a bad argument. Warnings are the operator's to-do list, printed loudly, not a failure.

## Steps

1. `src/lib/ops-audit.ts`: pure `buildOpsReport({ now, rates, turns, events })` over structural inputs plus `formatOpsReport`. Signals counting stays owned by `summarise` in `src/lib/events.ts`; this module only names turns and classifies. Turn ids listed per finding are capped at `MAX_LISTED_TURN_IDS` with the exact count kept.
2. `scripts/ops-audit.mjs` (`pnpm ops:audit`): registers the alias hooks, collects rows with `collectRows(now)`, reads turns and events from the store, prints the human report or `--json`. `--now=yyyy-mm-dd` previews a future date, mirroring `rate-cards`.
3. `tests/unit/ops-audit.test.js` (`pnpm check:ops-audit`, also inside `pnpm test`): clean pass; stale and due-soon drafts (blank, five fields, indicative invents no source); lock-from-failed breach; the four impossible-record breaches; one-sided pairs and field mismatch; consistent failures warn with capped id lists; a sentinel figure planted in a turn's rows never reaches the serialized report.
4. `.github/workflows/ops-audit.yml`: weekly Monday 06:00 UTC plus manual dispatch. In CI the rate half is authoritative (the tables live in git); the journal half reads an ephemeral store and says so (`empty_journal`). The JSON report uploads as a 30-day artifact. On the operator host the same workflow-equivalent command runs against `DATA_DIR`, where the journal findings mean something.
5. README: the audit documented beside Signals, with the scheduled-vs-host split stated plainly.

## Boundaries

- Do NOT scrape publisher PDFs or fill in any figure. A draft is a blank checklist; the numbers a person copies from the publisher's own document remain the audit trail (plan 013), and a row without a readable document stays indicative with `sourceUrl: null`.
- Do NOT weaken or duplicate the freshness rules. Detection reuses `rateCardFreshness` through `collectRows`; if this report and `pnpm check:freshness` ever disagree, `check:freshness` is right and this plan has a bug.
- Do NOT add trackers, beacons or new events. The journal already records what the audit reads; a second collection path would be a second thing to distrust.
- Do NOT gate `pnpm check` on this audit's journal half: an empty or young store is a normal state, and due-soon warnings are operator work, not a broken build. The rate half's stale breach is already gated by `check:freshness`.
- Do NOT turn the auditor into an auto-fixer. It names turns and drafts checklists; a person converts a turn id into a grounding fixture and copies a rate card. (Uber's auditor improves its bot with evals; ours improves fixtures, by hand, until the volume justifies more.)

## Verification

- `pnpm check:ops-audit`: the classifier rules above, on synthetic journals. No store is opened.
- `pnpm ops:audit --now=2028-12-08`: the 2027 medical cards read stale (lapsed 2028-01-01) and the indicative vintage reads due soon (24 days left), exit 1, drafts blank. `pnpm ops:audit --now=2026-12-11`: no rate breach at the revalidation date.
- `pnpm ops:audit --json` parses as JSON and contains no figure from any turn.
- `pnpm check` passes unchanged (the new suite runs inside it via Vitest; the script itself is operational tooling like `signals`, deliberately outside `check-all`).
- **Done when**: a contributor who has never run the audit can point at next quarter's lapses and last night's failed turns from one command, and the day the freshness check would fail is a date the weekly run already warned about inside its 90-day horizon.

## Addendum (2026-12-11): auditor to issue, and the host schedule

The weekly run initially only printed warnings into a CI log nobody re-read. Two additions close the loop without touching the boundaries above:

1. **Issue automation.** `buildOpsIssue` in `src/lib/ops-audit.ts` renders a report as a GitHub issue body (findings, blank refresh checklists, one fixture checkbox per unverified turn id; still no figures). `scripts/ops-audit-notify.mjs` writes the body file and the workflow outputs (`actionable`, `title`, `label`). The workflow now captures the audit exit code without failing fast, uploads the artifact, opens one deduped issue labelled `ops-audit` (matching on `OPS_AUDIT_ISSUE_TITLE`), comments on it weekly while findings persist, and only then fails the job on a breach. Info-only runs (the empty CI journal) stay silent. The title is a dedupe key: changing it orphans the old issue.
2. **Host schedule.** The journal half needs the real store, and the production image ships only the standalone build (no `scripts/`), so the schedule runs from an operator checkout against the volume mountpoint. The README carries the weekly crontab line. This is a documented operator step, not shipped automation: there is no in-repo scheduler to trust with `DATA_DIR`.
