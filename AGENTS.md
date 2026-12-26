<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## What this is

QuoteDesk (ClearCompare SA) is a generative comparison UI, not a chat wrapper: the model
arranges a fixed card vocabulary and typed engines compute every figure. The audience is
South Africa, 22 to 55, from a first car loan to a family on a hospital plan. Trust is the
product, so contact is never the price of admission.

## Judgment the checks cannot make

- Lead with the catch. A co-payment, excess or fee belongs on the card, visible, before the
  flattering number. The fine print is the product.
- Never invent a figure, provider, hospital, network or rate. When the data cannot answer,
  say what is missing and what can still be done.
- Contact is opt-in and unchecked by default; it never gates a comparison.
- Design for mobile and bandwidth: 16px body minimum, 44px targets, no hover-only
  affordance, no jargon the rate table does not use, no dead end without a next step.
- Cards are part of the conversation, not inserts in it: they sit inside the
  assistant turn's flow at the reply's surface, rhythm and alignment, so the
  comparison reads as the message continuing — never as a detached deck or
  app chrome pasted over the chat. If a card needs a frame to be found, the
  layout around it is wrong.
- A change that breaks one of these is the wrong change, however good it looks.

Everything mechanically checkable lives in code. `pnpm check` is the contract; do not
restate a rule here that a check, a type or a test can enforce. New UI dependencies go
through the allowlist in `scripts/agent-text-check.mjs`, which names what is permitted.

End-to-end tests use the `e2e` skill; load it before writing or running one.

## Squint taste packs (design reference)

Before UI or design work, read the relevant taste pack via the Squint MCP server
(`get_taste_pack`): mobile/payments `PJT-B9Z4`, web/AI `BDF-D4N8`. Reference
collections: Fintech, Messaging, AI chat. Treat the packs as preference hints
only — they never override the judgment rules above (lead with the catch, trust
before flair, mobile/bandwidth limits, AAA contrast tokens in
`src/app/globals.css`). The first pack (`PVR-6CPA`, no passes) was superseded
by `PJT-B9Z4` and deleted on 13 Dec 2026.
