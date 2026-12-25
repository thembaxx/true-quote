# Product evals

Two end-to-end evals prove the running app works as expected, without a model
call and without a paid request. They complement `pnpm check` (offline text and
unit checks) and the focused audits (`pnpm visual:audit`,
`pnpm accessibility:audit`) with one pass over the live HTTP surface and every
reader-facing capability in a real browser. After a production build,
`pnpm check:bundle` checks total and per-route client budgets, and
`pnpm perf:route` against a running production server records route transfer,
TTFB, LCP and CLS for `/` and `/renewal`.

Both need a running server:

```sh
pnpm dev            # or: pnpm build && pnpm start
pnpm eval:api       # HTTP, headers, guards, discovery surfaces
pnpm eval:ui        # browser journeys and design invariants
pnpm eval:product   # both, in order
```

Point them at another host with `EVAL_BASE_URL` (or `BASE_URL`); the default is
`http://localhost:3000`.

## In CI

`.github/workflows/ci.yml` runs both evals on every pull request and on
pushes to `main`, in the `e2e` job:

1. The job builds the production app and installs the Playwright browsers.
2. The `Product evals (live)` step starts `pnpm start` on port 3000, points
   `EVAL_BASE_URL` at it, and runs `pnpm eval:api` and `pnpm eval:ui`.
   Both run even when the first fails; the step fails if either fails.
3. Screenshots go to `test-results/product-evals` and are uploaded with the
   `e2e-artifacts` artifact.
4. The server stops before Playwright starts its own for the e2e matrix.

Neither eval needs a model key or network access beyond the local server, so
the CI job needs no secrets. They are not part of `pnpm check` because that
contract is offline (no server, no build). Run `pnpm eval:product` locally
against any running server to get the same evidence before opening a pull
request.

## What `eval:api` proves

- Every public page answers 200 HTML with one h1, one main landmark, `lang="en-ZA"`, a canonical link and a title.
- An unknown page answers 404 with a way back to the desk and to Help.
- Safety headers (CSP, HSTS, nosniff, referrer policy, permissions policy, no `x-powered-by`) hold on pages and API routes.
- `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, the web manifest and the OG image answer in the promised shape.
- `/api/health` answers 200 or 503 with the documented JSON shape and names no directory path.
- `/api/generate-ui` refuses GET, non-JSON, foreign origins, cross-site metadata, malformed or empty bodies, oversized bodies and unsafe chat ids before any model work.
- `/api/decision` refuses the same guards and never mints a decision id or reference for an unknown turn or proposal.
- Resume answers 204 for an unknown journal and never 5xx for a bad id.
- OCR assets serve only the allowlisted files, with a narrow CSP, and reject traversal.
- Env files, `package.json` and `.git/config` are not served.

## What `eval:ui` proves

The browser suite seeds the deterministic medical and intake transcripts with
unique ids per run, so a turn recorded on the server by an earlier session can
never change the result.

- **Public pages**: structure, overflow, 13px type floor and zero page errors at 390 and 1440 px.
- **Entry and composer**: examples fill without sending, draft survives reload with a "not sent" prompt and one-tap clear, offline banner appears and clears, skip link is the first tab stop and moves focus to main.
- **Settings and onboarding**: dialog opens, theme applies and survives reload, Escape returns focus, onboarding advances to review, states its storage scope and closes with zero model calls.
- **Seeded results**: verified `Matched` pill, catch before price, provenance line, no `undefined` or `NaN`, zero model calls on restore, price-period switch to the yearly figure with the care gap named, catch comparison across all options, detail sheet with catch, provenance, "Why this price?" rate-row facts, "What this does not confirm" gaps and catch-first "Copy plan summary", focus returns after Escape, and the shortlist gate refuses an unjournalled turn.
- **Local follow-ups**: catch comparison, hospital refusal with the provider question, and no model call for either.
- **GP scenario and decision review**: exact visits, kept scenario with stated scope, private note saved and kept across reload, report preview includes the watch-for section and excludes private notes and household inputs, private note and household inputs stay out of device-wide storage before an explicit save, no overflow at 320 px.
- **Keyboard-only journey**: Tab reaches View details, Enter opens the sheet, Escape closes and returns focus, Tab reaches Review decision and Save decision, Enter saves, zero model calls.
- **Compare shelf**: kept count in the header, quote, price and catch in the sheet, Escape closes; keep-one drops the other quote with its catch shown; each row shows when it was checked; an older rate snapshot is flagged; offline keeps quotes readable, disables Reopen and shows the offline notice.
- **Saved check save timing**: the Save check button unmounts at once, Saved and Undo show, the kept check appears in the composer menu, zero model calls.
- **Intake card**: trust line, progress, labelled child ages, review step, explicit submit, no model call before submit.
- **Design invariants**: in light and dark at 390 px, no overflow, no text under 13px, 44px interactive targets, and every visible text pair clears WCAG AAA (7:1 body, 4.5:1 large).
- **Motion and accessibility preferences**: reduced motion leaves no running animation over 200ms and no transitioned transform; forced colours keep cards readable with no overflow.
- **Bandwidth**: no OCR or model assets on entry, bounded resource count (logged in the output).

Evidence screenshots are written to the system temp folder (`quotedesk-evals`),
never into the repository. Set `EVAL_OUT` to change the folder.

## Visual diff

`pnpm visual:diff` captures six key screens (entry light/dark at 390 px, Help,
seeded results light/dark at 390 px and results at 1440 px) and compares them
with a tolerant PNG diff in pure Node: small anti-aliasing noise passes, real
layout or colour changes fail. The baseline lives in the system temp folder
(`quotedesk-evals/visual-baseline`) or `VISUAL_BASELINE`, so no binary images
sit in the repository. The first run creates the baseline; run
`pnpm visual:diff --update` after an intentional visual change. It needs a
running server (`EVAL_BASE_URL`) and is not wired into CI because font
rendering differs across operating systems.

## When an eval fails

A failure names the check and the measured value, for example the failing
contrast ratio or the overflowing width. Fix the app, not the assertion. If a
seed changes, change the fixture id scheme only if the eval still proves the
same trust rule. Keep both evals free of model keys and paid calls: any test
that would submit to the model must be mocked or avoided.
