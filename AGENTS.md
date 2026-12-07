<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Component source policy

One owner per control. Never render two libraries for the same interaction.

1. **EasyUI (easyui.site), adapted into the repo** for the visual and motion pattern when it
   covers the need: AI Response, Animated Number, Animated Tabs, Date Picker, Form, LockInput,
   Stepper, SpringSelect, StretchSwitch, Morphing Button, Skeleton.
2. **shadcn/ui** for the accessible primitive when EasyUI has no suitable alternative:
   Dialog, Sheet, Switch, Tabs, Select, Popover, Calendar, Input, Label, Button, Radio Group,
   Slider, Tooltip, Dropdown Menu, Progress.
3. Nothing else.

shadcn primitives live in `src/components/ui/` and read this project's semantic tokens through
the variable bridge in `src/app/globals.css`. Never import the default shadcn theme, radius or
font, and never add a third component system. Keep Phosphor icons. `@ui-sdk` is removed; do not
reintroduce it.

## Product goal

ClearCompare SA is a **generative comparison UI**, not a chat wrapper. The model composes a
fixed vocabulary of cards (`SectionGrid`, `MetricCard`, `ProductComparisonCard`,
`AnnualCostCard`, `ScenarioSimulatorCard`, `ActionButton`) out of tool results, streamed as
JSONL patches and rendered by `@json-render`. Simple means one catalog, six components, one
layout rule. Powerful means any question the six engines can price comes back as its own
arrangement, with a figure under every claim.

The model chooses the arrangement. It never chooses the numbers: every figure is copied from
a tool result and re-derived by `verifySpec` before a card may offer Lock Quote. A new card is
a catalog entry in `src/lib/catalog.ts` plus a registry entry in `src/components/registry.tsx`,
never a prompt rewrite.

Audience: South Africa, ages 22 to 55, comparing medical aid, short-term and life insurance,
and personal credit. One interface has to serve a first car loan at 22 and a family on a
hospital plan at 45. That sets the design constraints: 16px body minimum, WCAG AA contrast on
caveats and fine print (the fine print is the product), 44px targets, no hover-only affordance,
no jargon the rate table does not use, and no dead end without a next step.

## Origin and principles

The goal is to replace the lead-gen comparison site. Today a South African compares medical
aid, car insurance or a loan through a 15-step aggregator questionnaire, gets sold to a call
centre, and is handed an opaque PDF. The bet here: intent in, tool call out, deterministic
math, and cards that lead with the catch. Incumbents monetise raw leads; this app monetises
being right, so trust is the product and contact is never the price of admission.

1. **Expose the catch first.** Co-payments, excess, deductibles and NCA fees belong in a
   visible warning block on the card, not behind a PDF link. `finePrintCatch` is a required
   catalog prop and the verifier compares it character for character.
2. **Keep the math deterministic.** Typed tools compute every figure; the model arranges and
   never calculates. `verifySpec` re-derives each number from the tool results that produced it.
3. **Contact info is opt-in.** Comparison is never gated behind a phone number. A callback is
   an unchecked-by-default choice inside Lock Quote, recorded with the decision.
4. **Design for mobile and bandwidth.** Specs stream as small JSONL patches into scannable
   cards, ZAR figures are tabular so columns line up, and nothing waits on a page reload.

A change that violates one of these is the wrong change, however good it looks.
