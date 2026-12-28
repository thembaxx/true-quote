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

## Design and UX rules

### Corner radius and shapes

1. Scale corner radii to the component size.
2. Match nested curves by subtracting the inset from the outer radius, down to zero.
3. Reserve pills for controls that benefit from that shape. Use other shapes for ordinary buttons and tags.
4. Use the same radius for components of the same type and size.

### Spacing and white space

5. Prefer 4, 8, 12, 16, 24, 32 and 48 CSS pixels on the web or points in SwiftUI.
6. Keep related items closer together than separate groups.
7. Leave padding between text and every card edge.
8. Use open space to guide attention. Remove empty stretches that push useful content away.

### Alignment and layout

9. Align headings, body copy, icons and actions to common edges and baselines.
10. Standardize icon size, stroke weight and distance from labels.
11. Indent nested menu levels so the hierarchy is visible.
12. Let the content determine the layout. Mix plain rows, prose and sections instead of repeating equal-sized cards.

### Typography and information hierarchy

13. Give each section one clear focal point.
14. Use bold type selectively to distinguish priorities.
15. Keep secondary text quieter while maintaining readable size and contrast.
16. Emphasize key amounts and align comparable figures with tabular digits and consistent units.

### Color and decoration

17. Avoid default blue-purple gradients and glow effects.
18. Leave ordinary icons unboxed. Use a colored background only when it adds meaning.
19. Remove redundant borders and nested card frames.
20. Keep shadows soft and natural where depth clarifies an interaction.
21. Pair state colors with words or recognizable symbols.

### Product identity

22. Build the home screen around the comparison task. Avoid generic landing-page templates.
23. Choose a visual style that helps people assess costs and conditions.
24. Use real product content, sourced data and available actions. Never invent features.
25. Keep QuoteDesk branding, type and interaction patterns consistent across screens.

### Visual review before delivery

Open a browser and capture the running interface at desktop, tablet and phone sizes.
Inspect each capture against all 25 rules, including information density and how
the layout adapts. Fix issues, recapture the affected states and inspect the new
images. Report which surfaces and viewport sizes were checked. Distinguish browser
emulation from physical devices and native simulator captures. Code checks alone
cannot establish visual quality.

## Squint taste packs (design reference)

Before UI or design work, read the relevant taste pack via the Squint MCP server
(`get_taste_pack`): mobile/payments `PJT-B9Z4`, web/AI `BDF-D4N8`. Reference
collections: Fintech, Messaging, AI chat. Treat the packs as preference hints
only — they never override the judgment rules above (lead with the catch, trust
before flair, mobile/bandwidth limits, AAA contrast tokens in
`src/app/globals.css`). The first pack (`PVR-6CPA`, no passes) was superseded
by `PJT-B9Z4` and deleted on 13 Dec 2026.
