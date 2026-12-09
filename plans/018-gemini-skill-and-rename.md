# 018 — Gemini frontend skill adoption and QuoteDesk rename

Status: DONE (2026-12-09). Verified: `pnpm check` green incl. the new
em-dash gate (103/103 files clean), typecheck and lint clean,
`pnpm visual:audit` 30/30 at desktop and 390x844 (screenshots inspected:
monumental headline fits with composer above the fold at both widths).
Storage keys and deployment URL deliberately unchanged, so saved quotes,
theme and chats survive the rename.
Source: `docs/research/gemini-frontend-design-analysis.md` (primary source
the skill file itself). Scope per the 2026-12-09 request: implement every
Adopt item from that analysis, plus rename the product to **QuoteDesk**,
tagline **"Ask once. Compare side by side."**, hero headline
**"Medical aid, car cover, and personal loans in one place."**

## Rename rules

- User-visible brand becomes QuoteDesk everywhere: wordmark, header aria
  label, page sr-only heading, metadata and manifest, legal and help copy,
  share text, PDF headings, system prompt persona line, README title,
  AGENTS.md product line, e2e title assertions.
- Internal identifiers deliberately unchanged: `truequote.*` storage keys,
  `truequote.db`, temp dir `true-quote`, package name, deployment URL. Users
  keep their saved quotes, theme and chats.
- Historical records stay historical: plans and research archives keep the
  old name where they describe past work.
- Receipt reference prefix (CC-) unchanged: it is a record code, not brand copy.

## Identity and hero

1. Wordmark: semibold, callout size in the header (skill: brand presence
   over nav links).
2. Empty-state H1 becomes "Medical aid, car cover, and personal loans in
   one place." with `sm:text-large-title` monument scale on desktop,
   title-1 on mobile so the composer stays above the fold at 390x844.
3. Subline becomes the tagline exactly: "Ask once." in ink, "Compare side
   by side." muted, keeping the 016 unblur treatment.
4. Metadata: title "QuoteDesk: Ask once. Compare side by side.", template
   "%s: QuoteDesk", applicationName and siteName QuoteDesk, descriptions
   rewritten around the tagline. Manifest name QuoteDesk, description
   tagline led.

## Typography and copy (skill section 1 and 4)

5. Sentence case: drop `uppercase` from the two headings
   (`CompareSavedSheet`, `LegalPage`).
6. 13px floor above the fold: header badge, shared `Pill`, `MetricCard`
   delta pill and audit row label move from micro (12px) to caption (13px).
7. Mono discipline: prose and counts back to sans (empty-state dataset and
   trust lines, collapsed audit pill, audit state labels). Mono remains
   only for receipt reference codes and genuine ledger codes. Figures keep
   tabular sans.
8. Em-dash sweep of user-facing copy only: disclaimers in CardExtras and
   RateCardNote, lock sheet footer, deterministic-spec caveat, error page,
   help, privacy and data-usage prose, PDF headings and notes, catch
   strings in data files, metadata titles. Comments, code and the intake
   parser (which matches user text) untouched. New gate:
   `scripts/em-dash-check.mjs` wired into `scripts/check-all.mjs`, scanning
   `src/app`, `src/components`, `src/lib/data`, `quote-pdf.ts` and
   `deterministic-spec.ts` for the em-dash character on non-comment lines.

## Motion hygiene (skill section 3)

9. easyui token pass: `ai-response.tsx` hardcoded durations and string
   easings move to `duration`/`ease` tokens (block entrances, caret,
   generating bars, action rows). Functional loops (streaming caret,
   generating pulse) stay, now tokenised. `animated-tabs` 180ms becomes
   the short token. Unused header orb code stays as library surface.

## Process (skill section 5)

10. `scripts/visual-audit.mjs` plus `pnpm visual:audit`: Playwright at
    1440x900 and 390x844 over `/`, `/help`, `/privacy`, asserting no
    horizontal overflow, H1 settled at full opacity, and no visible text
    under 13px in the opening viewport. Screenshots to
    `test-results/visual-audit/`. Manual or pre-release only, not inside
    `pnpm check` (that suite stays browser-free by design).

## Verification

- `pnpm check` (now incl. em-dash gate), typecheck, lint.
- `pnpm visual:audit` against the dev server, screenshots inspected.
- Live pass: desktop expanded hero, 390x844 mobile hero with composer
  above the fold, new name in header, title and PDF share text.
- `pnpm format:check` expected to keep failing only on the pre-existing,
  untouched `opencode.json`.
