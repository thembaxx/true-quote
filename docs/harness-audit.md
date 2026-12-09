# Harness audit: prompt and structure against the unhobbling taxonomy

Date: 2026-12-09. Method: Lance Martin, "Unhobbling agent harnesses"
(https://claude.dev/blog/unhobbling-agent-harnesses/), applied to every
agent-facing surface this repo carries. Each rule found is classified
**keep** (it enforces a boundary or a check owns it), **fixed** (changed in
this pass), **ablate** (a measured removal experiment is set up; nothing is
deleted on faith), or **monitor** (kept, with the signal that would reopen
it). The article's benchmark percentages are Anthropic's support-desk
numbers, not measurements of this repo; where this repo has no measurement,
the finding says so.

## Surfaces audited

1. **Dev harness**: `AGENTS.md`, the `pnpm check` contract
   (`scripts/check-all.mjs`, `scripts/agent-text-check.mjs`, Vitest suites),
   and the one local skill under `.agents/skills/`.
2. **Product harness**: `src/lib/system-prompt.ts` (`SYSTEM_RULES`),
   `src/lib/tools.ts`, the deterministic gate in
   `src/lib/requirements.ts`, and the route wiring in
   `src/app/api/generate-ui/route.ts`.
3. **Eval tooling**: `scripts/agent-text-ablation.mjs`,
   `scripts/llm-routing-eval.mjs`.

Tracked agent-facing text today (`pnpm audit:agents`): 143 968 B unique
across root instructions (2 689 B), the one local skill (9 539 B), project
docs (131 398 B, mostly historical `design/` briefs that no instruction
loads by default), and `skills-lock.json` (342 B). Host-installed skills
are not vendored in this repo and are outside this inventory; they load on
demand by description, not by fixed process.

## Dev harness findings

| Article anti-pattern      | Finding here                                                                                                                                                                                                                                 | Verdict                                                                                          |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Verification rituals      | None in `AGENTS.md`. Verification is one final gate: `pnpm check` runs the text checks then Vitest; `verify:local` adds typecheck, lint, format and e2e-fast after the work, against named criteria.                                         | Keep                                                                                             |
| Redundant review steps    | No intermediate reviewer, evaluator agent, or per-step approval is mandated anywhere in the repo instructions.                                                                                                                               | Keep                                                                                             |
| Reasoning scaffolds       | None. No "think step by step", brainstorm tags, or scripted reasoning in `AGENTS.md` or `src/lib/system-prompt.ts` (searched).                                                                                                               | Keep                                                                                             |
| Fixed process guidance    | The only fixed blocks are the two generated Next.js blocks (`AGENTS.md:1-17`), re-added by `next dev`; the check (rule 6) requires them committed. Nothing else prescribes step order.                                                       | Keep (irreducible)                                                                               |
| Narrow tools              | Many single-purpose `check:*` scripts in `package.json`, but the model-facing entry point is the single `pnpm check`; behaviour checks live under Vitest where they can be filtered by name. No overlapping tool mandates a choice per turn. | Monitor: reopen only if agents start picking among check scripts instead of running `pnpm check` |
| Mis-calibrated sub-agents | No mandatory delegation or fixed roles in any repo instruction. Skills load on demand.                                                                                                                                                       | Keep                                                                                             |
| Boosters                  | No `IMPORTANT` / `MUST` / `CRITICAL` in `AGENTS.md` or `SYSTEM_RULES` (searched). Lowercase "never" and "must not" in the prompt are boundary directives with reasons attached, not effort boosters.                                         | Keep                                                                                             |
| Resource signals          | No token budget, step cap, or countdown is stated to the dev agent in repo config (`opencode.json` declares only the e2e MCP server). The host harness owns those signals.                                                                   | Monitor: platform-owned, not repo-fixable                                                        |

What remains in `AGENTS.md` after the 2026-12-07 prune is judgement with
its reasons (lead with the catch, never invent a figure, contact never
gates), and every mechanically checkable claim now has a check as owner.
That is the article's recommended end state, reached independently.

## Product harness findings

Tru's prompt is prescriptive by design, and most of the prescription is
**boundary enforcement**, which the article says to keep: the narrow
per-category tools (`searchMedicalPlans`, `calculateCreditCardOptions`,
`calculateHomeLoanOptions`, and so on in `tools.ts`) exist so a phone is
never priced as contents cover and a bond is never priced with the
personal-loan engine. Routing rules that restate tool descriptions
(`system-prompt.ts:22` versus the descriptions in `tools.ts`) are kept for
now: the prompt is the planning surface and the tool description is seen
at call time; separating them is a future ablation, one variable at a time.

| Section (`system-prompt.ts`)                                                            | Classification                                                                                                                                                                                                                                                                                                                | Verdict                                                     |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| STOP CHECK (formerly lines 7-14)                                                        | Reasoning scaffold: "list the required inputs, mark each given or missing" duplicates the deterministic gate, which reads required inputs from the tool schemas (`requirements.ts:20-23`) and injects the authoritative missing list per turn (`route.ts:213-214`, enforced with `toolChoice: "none"` at `route.ts:250-253`). | **Removed after ablation** (run below; condition C landed). |
| INTAKE RULES restatement (formerly line 29)                                             | Same scaffold, repeated in one line.                                                                                                                                                                                                                                                                                          | Removed with STOP CHECK (condition C).                      |
| INTAKE examples (lines 38-43)                                                           | Fixed worked examples. Plausible scaffold, but one variable at a time: not touched by this ablation.                                                                                                                                                                                                                          | Monitor; next ablation candidate                            |
| ROUTING, FILTER, DATA, UNAVAILABLE, METRIC, YEAR, PROFILE, CHART, COMPARE, REFINE rules | Boundary and output-contract rules: never invent a figure, copy caveats exactly, one `UnavailableCard` when data cannot answer, required `finePrintCatch` (also enforced by check 4 in `agent-text-check.mjs`).                                                                                                               | Keep                                                        |
| LAYOUT and PRICED CARDS rules (lines 90-100)                                            | Already unhobbled in structure: the server rebuilds priced cards from tool results, so the model emits only what the builder does not produce. The prompt forbids literal priced specs because they truncate mid-stream and lose the turn.                                                                                    | Keep                                                        |
| OUTPUT FORMAT                                                                           | Contract with the catalog renderer; the anti-invention clause duplicates DATA RULES by intent, at the point of emission.                                                                                                                                                                                                      | Keep                                                        |

**Resource signals.** The route caps output at `MAX_OUTPUT_TOKENS = 8192`
(`route.ts:75`) and 8 steps (`route.ts:249`), neither shown to the model.
Per the article these are hard backstops, which it says to keep. Two
differences from the article's failure case: this is a single-turn task,
not a shift of tickets, so there is no early wrap-up incentive; and the
8192 cap no longer has to carry literal priced cards, because the server
rebuilds them (PRICED CARDS rule). Verdict: **monitor**. The signal that
would reopen this is truncated streams in the run journals
(`src/lib/runs.ts`); if truncation appears, raise the cap before
considering showing a budget. No change made.

## Fixed in this pass

1. `AGENTS.md` pointed agents at `.agents/skills/e2e/SKILL.md`, which does
   not exist in this repo (the only local skill is `uncheap-the-ui`; e2e is
   a host skill). Replaced with the skill named directly, no path.
2. `scripts/agent-text-check.mjs` gained rule 8: every backticked path in
   `AGENTS.md` must exist in the repo, with fixtures for the extractor, so
   a referenced path cannot rot silently again.
3. `scripts/agent-text-ablation.mjs` condition B sliced `AGENTS.md` from a
   `## Product goal` heading that no longer exists (now `## What this
   is`), so the ablation would have thrown instead of running. Heading
   updated; the error message now says to update the slice when headings
   move. The audit tooling itself had been hobbling the measurement.

`docs/agent-text-eval.md` is the dated 2026-12-07 record and still
describes checks 1-7; this document supersedes its check count.

## STOP CHECK ablation (run 2026-12-09; condition C landed)

`scripts/system-prompt-ablation.mjs` (`pnpm eval:stop-check`, dry run with
`pnpm eval:stop-check:dry`) reuses the routing eval's 17 cases (3 of them
must-call-none) and compares three prompt conditions:

- **A** full `SYSTEM_RULES` (15 618 chars, control)
- **B** STOP CHECK section removed (14 502 chars)
- **C** B plus the INTAKE RULES restatement removed (14 407 chars)

Condition C removes 1 211 chars, 7.8% of the prompt. Beyond tool-choice
hits it reports numeric tool arguments that appear nowhere in the person's
words (the invented-default failure STOP CHECK exists to prevent) and mean
total tokens per call where the SDK reports usage. The dry run verifies
the conditions build and counts cases; it makes no model calls.

Pre-registered decision rule (also in the script header, written before
any live run): land condition C (delete STOP CHECK and its restatement)
unless A beats C on tool-choice hits in aggregate **and** the margin comes
from the must-call-none cases or from invented numeric arguments. A tie or
a C win deletes.

Live run (`--reps 3`, gemini-3.5-flash-lite, 51 calls per condition before
errors):

| Condition               | Hits                 | Must-call-none | Invented numeric args | Mean total tokens |
| ----------------------- | -------------------- | -------------- | --------------------- | ----------------- |
| A full                  | 45/51                | 3/9            | 15                    | 6 674             |
| B no STOP CHECK section | 43/50 (1 API error)  | 2/9            | 13                    | 6 396             |
| C ablated               | 43/49 (2 API errors) | 2/8            | 15                    | 6 372             |

How the rule was applied, with the error accounting stated plainly:
completed-run hit rates tie (A 88%, C 88%) and priceable cases were
perfect in both (42/42 and 41/41 completed runs). The must-call-none cases
the scaffold exists for missed identically in every condition: the
missing-details case and the hospital-network case went 0/3 in A, B and C
(the production gate covers both turns regardless of prompt text). The one
case that separated raw counts, declined-details, was perfect in A (3/3)
and perfect on completed runs in C (2/2, plus one API error); the entire
raw hit margin is error denominators, not behaviour. Invented numeric
arguments tie at 15 (the scaffold demonstrably did not prevent them; the
deterministic intake parsing is what protects production turns). Under
the rule, ties delete, so **condition C landed**: the STOP CHECK section
and its INTAKE restatement are removed from `SYSTEM_RULES`, which now
matches tested condition C exactly (14 407 chars; the script's
reconstruction of the former control reproduces the original 15 618 /
14 502 char counts, confirming the archived text is faithful). The script
remains runnable as a regression check against the archived control.

## Verification of this change

- `node scripts/system-prompt-ablation.mjs --dry-run`: conditions build at
  15 618 / 14 502 / 14 407 chars, self-check passes, 17 cases counted.
  After landing C, the same dry run still reproduces those counts from the
  archived control, and condition C matches the live `SYSTEM_RULES`.
- `node scripts/system-prompt-ablation.mjs --reps 3` (live): results in
  the ablation section above; condition C landed under the pre-registered
  rule.
- `pnpm check` (after landing C): 28 079 cases, 0 failing (agent text
  check 276/276, including the new rule 8 and its fixtures), plus 346
  Vitest tests passing.

## Limitations

- This audit is text inspection against the article taxonomy plus the
  repo's own checks. The one live measurement is the STOP CHECK ablation
  above (3 replicates, one model); every other cost figure quoted is the
  article's, not this repo's. The ablation's 2-vs-0 API error split is
  itself a small-sample caveat, recorded rather than smoothed over.
- The product ablation measures the prompt without the production gate on
  purpose (that is what isolates the scaffold's contribution), so its
  results will overstate STOP CHECK's production value: in production the
  gate already forces `toolChoice: "none"` on missing-details turns.
- Host skill contents and the host harness's own budget signals are
  outside repo control and outside this inventory.
