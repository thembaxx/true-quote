# 014 — Deployable store beyond one file

- **Status**: DONE for Option A (2026-12-08) — persistent-volume deploy shipped; Option B below remains the documented path if multi-instance serving is ever required
- **Severity**: HIGH for any real deployment
- **Category**: Infrastructure
- **Estimated scope**: decision + `src/lib/db.ts`, `src/lib/runs.ts` stream journal, env docs

## Problem

The trust loop lives in files under `DATA_DIR`: one SQLite file
(`src/lib/db.ts`) plus per-chat stream journals (`src/lib/runs.ts`,
`streams/<chatId>.sse`). On a serverless host without `DATA_DIR` both fall
back to the OS temp directory, which is per instance: a turn recorded by one
request cannot be locked by the next, and the refusal reads to the user as
"unknown turn". `README.md` states this plainly; it is a safe refusal, not a
working deploy.

Landed already: `storeModeFor` in `src/lib/data-dir.ts` classifies the three
shapes (configured, project, temp-fallback) and `GET /api/health` answers
503 in the temp-fallback shape, so the misconfiguration is observable at
deploy time instead of surfacing as refused locks.

## Decision (2026-12-08): Option A, persistent volume

Chosen because it changes no storage semantics, adds no dependency (the
`ALLOWED_PACKAGES` policy in `scripts/agent-text-check.mjs` is untouched) and is
verifiable end to end: the `Dockerfile` runs the standalone build with
`DATA_DIR=/data`, `docker-compose.yml` mounts the named volume there and
health-checks `/api/health`, and the standalone runtime was verified across a
process restart against one `DATA_DIR` (propose on the first process, bind on
the second). The cost is accepted openly in README: one instance, no
load-balancer scale-out, until traffic or hosting forces Option B.

## Decision needed before code (Option B, if ever required)

Pick one, in writing, in this plan's Status line:

- **A. Persistent volume.** Keep SQLite and the stream files; require
  `DATA_DIR` on a mounted volume (a long-lived container/VM, or a host with
  durable disk). Smallest change; locks the app to single-machine serving.
- **B. Database-backed store.** Move the SQLite tables to Postgres (or
  equivalent) via `DATABASE_URL`, and move stream frames either into the
  database or to object storage. Multi-instance, but a dependency and a
  migration.

Note the architecture constraint in `scripts/agent-text-check.mjs`:
`ALLOWED_PACKAGES` is the repo's dependency policy. Option B adds a client
package and must amend that allowlist in the same change, with the reason
stated. There is no built-in Postgres client in Node; do not hand-roll a
wire protocol.

## Steps (option B sketch, if chosen)

1. Add the client dependency and extend `ALLOWED_PACKAGES` with a comment
   naming this plan.
2. Port the schema in `src/lib/db.ts` (events, turns, decisions) keeping the
   transaction boundaries identical: turn+event, proposal+lock event and
   bind+event commit together or not at all. The checks in
   `scripts/decision-check.mjs` and the runs journal tests are the spec.
3. Decide where stream frames live (database rows or object storage) and
   port `openRunJournal`/`streamIsDone` behind the same interface; resume
   must replay byte-identical frames.
4. `DATABASE_URL` joins `.env.example`; `storeModeFor` gains a
   database-backed mode (persistent) and `/api/health` reports it. The
   temp-fallback 503 remains for hosts that configure neither.
5. Provide a one-off import of an existing `.data/truequote.db`, mirroring
   the JSONL import the store already does on first open.

## Boundaries

- Do NOT change transaction boundaries, ids, or the verify-before-lock
  rules in `src/lib/decisions.ts`; storage moves, semantics do not.
- Do NOT silence the temp-fallback warning or health 503; they are the
  deploy guardrail until a real store is configured.
- Do NOT store income or profile values that redaction currently keeps out
  of the journals.

## Verification

- `pnpm check` passes unchanged against the new backend (it stages throwaway
  stores already, so point its fixtures at the test backend).
- Two processes sharing one backend: process A records a turn, process B
  locks against it. This is the case the file store cannot pass across
  instances and the reason the plan exists.
- **Done when**: a serverless deploy with only the database env set answers
  `/api/health` 200, streams, resumes and locks across instances, and
  `pnpm signals` reads the same numbers the lock path writes.
