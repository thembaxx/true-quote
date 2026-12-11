# Quote desk rebuild: tracked plan

Status: planning. No implementation started.

Goal: one minimal quote desk at `/`, in the spirit of the Gemini web app, using Geist and
Geist Mono only, with an inline intake card that collects the details a question needs and
then hands them to the existing verified tool flow.

Source of truth for the product rules: `AGENTS.md`. This plan does not override them.
Every removal below still has to preserve comparison, the catch, the source line, lock and
accessibility.

---

## 0. Decisions to settle first

- [ ] Engine scope: do we extend medical pricing to use `adults` and dependent ages, or do
      the intake fields stay limited to what the engines can price today?
      Recommendation: scope now (`dateOfBirth`, `children`, budget, chronic, province,
      sum insured, loan amount and term), extend the engines later.
- [ ] Income policy: income only sets a budget ceiling and an affordability caveat. It is
      never a premium. Confirm the card says this and confirm what the run journal may store.
- [x] Details entry point: retire the manual details panel entirely and let the intake card
      collect details? Recommendation: yes for the minimal desk. Add `selfEmployed` and
      `province` to the intake registry so no existing caveat loses its input.
- [x] Theme: adopt the Gemini-inspired neutral palette in section 4, then validate every
      token pair with `npm run check:contrast` before it is treated as final.

---

## 1. Entry point and routes

- [x] Move `src/app/quote/page.tsx` to `src/app/page.tsx` and rename `Home` to `QuoteDesk`.
- [x] Replace every hard-coded `"/quote"` with `"/"` in the desk:
      `ensureChatId`, `newComparison`, query stripping, any links.
- [x] Replace `src/app/quote/page.tsx` with a server redirect to `/`.
- [x] Delete `src/app/quote/layout.tsx` and move its metadata to the root.
- [x] Rewrite `src/app/layout.tsx` metadata for the desk, not the marketing page.
- [x] Keep `?q=` deep links working on `/`.
- [x] Delete the landing surface:
      `src/components/landing/*`, `src/lib/landing.ts`.
- [ ] Remove landing-only CSS from `src/app/globals.css` after checking every class is dead.
- [x] Keep `design/` screenshots and docs. They are evidence, not runtime.

Done when: `/` renders the desk, `/quote` redirects, no runtime landing import, build passes.

---

## 2. Requested removals

Each item is a real removal, not a hide.

- [x] Remove the homepage.
- [x] Remove "The quote desk" label next to the logo, and its divider.
- [x] Remove the "The quote desk · 2025 rates" subtext.
- [x] Remove the "How a turn works" section.
- [x] Remove the "Or start with a real question" section and its three starter cards.
- [x] Remove the "Add your details" button from the header.
- [x] Remove the mobile "More" menu duplication if the details panel is retired.
- [x] Remove the long footer disclaimer paragraph; keep one short line and move the rest to
      the verification pill or lock sheet.
- [x] Remove duplicate "Checked against the rate table" status lines.
- [x] Remove the `QuoteRecordRail` (right-hand summary rail) if the cards already carry the
      same figure and lock action.
- [x] Remove `ProfileFields` and the unused `ProfilePanel` if the intake card replaces them.
- [x] Remove the unused `STARTER_CHIPS` export from `IntentBar`.
- [x] Remove all `font-serif` usage.

Done when: `grep` finds none of the removed strings or components in `src`.

---

## 3. Typography: Geist and Geist Mono only

- [x] In `src/app/layout.tsx`, replace Goeist and Fraunces with `Geist` and `Geist_Mono`
      from `next/font/google`.
      Variables: `--font-geist-sans`, `--font-geist-mono`. Subsets: latin. Display: swap.
- [x] Remove the Goeist imports and both Fraunces CSS imports.
- [x] Remove `goeist` and `@fontsource-variable/fraunces` from `package.json` and the lockfile.
- [x] In `globals.css`:
      - [x] `--font-sans: var(--font-geist-sans), ...`
      - [x] `--font-mono: var(--font-geist-mono), ...`
      - [x] remove `--font-serif`, or alias it only during migration and delete it after.
      - [x] remove Fraunces optical sizing and `"SOFT"` / `"WONK"` variation settings.
      - [x] move `h1, h2, h3`, `.font-display` and `.figure` to the sans stack.
- [x] Replace every `font-serif` class with `font-sans` plus adjusted weight and tracking.
      Files: `brand.tsx`, `InlineResult.tsx`, `ErrorState.tsx`, `EmptyState.tsx`,
      `easyui/ai-response.tsx`, `desk/DeskPageHeader.tsx`, `cards/SectionGrid.tsx`,
      `cards/ScenarioSimulatorCard.tsx`, `cards/ProductComparisonCard.tsx`,
      `cards/ComparisonTable.tsx`, `cards/AnnualCostCard.tsx`, `LockQuoteSheet.tsx`,
      `live/LiveTuner.tsx`.
- [x] Keep Geist Mono for eyebrows, labels, figures and reference codes.
- [ ] Re-check tabular figures and column alignment after the swap.

Done when: no serif class, no Fraunces or Goeist dependency, contrast check passes.

---

## 3.5 Component source policy

One owner per control. Never render two libraries for the same interaction.

Priority order:

1. **EasyUI (easyui.site), adapted into the repo** for the visual and motion pattern when it
   covers the need: AI Response, Animated Number, Animated Tabs, Date Picker, Form,
   LockInput, Stepper, SpringSelect, StretchSwitch, Morphing Button, Skeleton.
2. **shadcn/ui** for the accessible primitive when EasyUI has no suitable alternative:
   Dialog, Sheet, Switch, Tabs, Select, Popover, Calendar, Input, Label, Button,
   Radio Group, Slider, Tooltip, Dropdown Menu, Progress.
3. Nothing else. In particular, remove `@ui-sdk` entirely.

### Tasks

- [x] Remove `@ui-sdk/core` and `@ui-sdk/react` from `package.json` and the lockfile.
- [x] Remove `@ui-sdk/core/layer.css` and `@ui-sdk/core/web.css` imports from
      `src/app/globals.css`.
- [x] Migrate the three current ui-sdk usages:
      - [x] `src/components/ui/Toggle.tsx` (`Switch`) to shadcn `Switch` (Radix).
      - [x] `src/components/ui/Sheet.tsx` (`Dialog`) to shadcn `Sheet` or `Dialog`.
      - [x] `src/components/ui/Segmented.tsx` (`segmented-control`) to shadcn `Tabs` or
            `RadioGroup`, whichever matches the semantics.
- [x] Initialise shadcn:
      - [x] `components.json`
      - [x] `src/lib/utils.ts` with `cn` (`clsx` + `tailwind-merge`)
      - [x] add `class-variance-authority`, `clsx`, `tailwind-merge`
      - [x] add only the Radix packages the chosen components need
- [x] Map shadcn's CSS variables to this project's tokens. Do not import the default zinc
      theme, default radius or default font.
- [x] Keep Phosphor icons. Adapt shadcn components that assume Lucide.
- [ ] Add the components actually needed, not the whole registry. Start with:
      `button`, `input`, `label`, `dialog`, `sheet`, `switch`, `tabs`, `select`,
      `popover`, `calendar`, `radio-group`, `slider`, `tooltip`, `dropdown-menu`.
- [x] Put every shadcn primitive in `src/components/ui/` and re-export a project-owned
      component where the app needs a specific look.
- [x] Document the policy in `AGENTS.md` so future work does not reintroduce a third
      component system.

Done when: `grep -r "@ui-sdk" src package.json` returns nothing, shadcn components render
with the project tokens, and no control is implemented twice.

---

## 4. Brand palette and visual direction

Palette: Pilo Black `#0F0F0F`, Charcoal `#212121`, Mid Gray `#808080`, Pure White
`#FFFFFF`, Electric Green `#C7FF2E`.

The 60/30/10 split:
- Light: 60% Pure White canvas, 30% neutral surfaces and secondary ink, 10% green accent.
- Dark: 60% Pilo Black canvas, 30% Charcoal and Mid Gray surfaces, 10% Electric Green
  accent.

Accessible adaptation: Electric Green stays the fill in both themes, with Pilo Black text
on it. In light mode, green text and icons use a darker accessible green (`#3F5A00`) because
Electric Green cannot clear 3:1 against white. The fill-to-surface boundary is not treated
as a standalone indicator, since the fill always carries text or a position indicator; the
text-on-fill pair is checked instead. The catch stays a warm amber, distinct from a generic
error.

The concrete tokens live in `src/app/globals.css` and every pair is checked by
`npm run check:contrast` in both themes.

### Layout

- [x] One centered column, max width about 720 to 760px.
- [x] Empty state: a short greeting, the composer directly under it, then three plain
      suggestion chips. No aside, no marketing cards, no numbered steps.
- [x] Conversation: user turn as a quiet right-aligned rounded bubble; assistant turn
      full width on the canvas, no bubble.
- [x] Header: wordmark left; theme toggle and at most one overflow action right.
      No "The quote desk" label.
- [x] Composer: one large rounded field with a circular send button. It docks to the bottom
      after the first turn.
- [x] Cards: white or near-white surfaces, 16px radius, 1px hairline, minimal shadow.

- [x] Keep the catch visually distinct from generic errors. It is a material term, not a
      failure. Done 2026-12-11: dedicated amber `--color-catch` tokens for catch surfaces;
      errors keep crimson `--color-warn` (see `design/design.md` §6).
- [ ] Use one accent. No gradient flood. A restrained static gradient is allowed only on a
      small brand or send control if it still reads as one system.
- [ ] Shape: pill for chips and icon buttons, about 24px for the composer, 16px for cards,
      24px for sheets. Confirm this does not break the 44px target rule.
- [ ] Shadows: almost none. Hairlines and surface steps do the work.
- [ ] Motion: keep the existing spring tokens but shorten durations. No ambient bobbing,
      no looping decoration. Respect `prefers-reduced-motion`.

Done when: 320, 390, 768 and 1440 screenshots in light and dark read as one quiet surface,
and every action still clears 44px.

---

## 5. Minimal desk shell

- [ ] Split `src/app/page.tsx` into `QuoteDesk`, `Conversation`, `ComposerDock` and
      `DeskChrome` so the page stays readable.
- [x] Rewrite `EmptyState`:
      - [x] one heading, "What are we comparing?"
      - [x] at most one short line of subcopy
      - [x] the composer
      - [x] three text chips: Medical aid, Car cover, Personal loan
- [ ] Collapse `DeskPageHeader` to a 44px row: category, small status, export icon when a
      record exists.
- [ ] Keep the pinned verdict only as a single 44px line in the dock.
- [x] Keep what-if and lock sheets. They are functional.
- [ ] Shorten `IntentBar` helper copy to one line.
- [ ] Quiet the EasyUI AI Response shell: remove model badge and duplicate header text if
      they do not carry meaning.

Done when: the first screen has no marketing section, one column at every width, and every
removed element has a replacement path to the same action.

---

## 6. Inline intake card

### Data and catalog

- [x] Create `src/lib/intake.ts`:
      `FIELD_IDS`, `FIELDS`, `IntakeAnswers`, `ageFromDateOfBirth`, `deriveSteps`,
      `composeDetailsMessage`, `validateStep`.
- [x] Add `IntakeCard` to `src/lib/catalog.ts`:
      `title`, `intro?`, `fields` (enum array of known ids), `submitLabel`.
- [x] Register it in `src/components/registry.tsx`.
- [x] Extend `Profile` in `src/lib/profile.ts` with `dateOfBirth`, `monthlyIncomeZar`,
      `adults`, `children`, and include them in `profileContext`.

### Fields

- [x] `dateOfBirth`: date picker, live age, at least 18, not in the future.
- [ ] `monthlyIncome`: money input and chips; helper says it sets a budget, never a premium.
- [x] `children`: stepper.
- [x] `adults`: stepper only if the engine prices extra adults.
- [x] `chronicSpend`: money input.
- [x] `province`: select.
- [x] `selfEmployed`: toggle, for credit caveats.
- [x] `sumInsured`, `loanAmount`, `loanTerm` for insurance and credit.
- [ ] Do not ask for a field that changes no figure, caveat or tool input.

### Behaviour

- [x] One question per screen. Question, one-line helper, control, "Step n of m".
- [x] Back chevron and a primary continue button, disabled until valid.
- [x] Dependent follow-ups derived locally from the counts, not a model round trip.
- [x] Review screen with editable rows, then the submit button.
- [x] Submit through an `IntakeProvider` context, following the `QuoteProvider` pattern.
- [x] Keep answers in local React state, not spec state, so income is not written into the
      transcript through `$bindState`.
- [x] Persist a draft in `sessionStorage` keyed by chat id and message id; clear on submit.
- [ ] Adapt EasyUI patterns into the repo: Date Picker, Form / LockInput, Stepper,
      SpringSelect, StretchSwitch, Morphing Button.
- [ ] Use shadcn/ui for behaviour and accessibility where EasyUI has no alternative:
      Dialog, Sheet, Select, Switch, Tabs, Popover, Calendar, Input, Label, Button,
      Radio Group, Slider, Tooltip.
- [ ] Never render an EasyUI control and a shadcn control for the same interaction.

### Verification and status

- [x] `readInlineSummary` ignores `IntakeCard`.
- [ ] `verifySpec` sees no figures from it.
- [x] An intake-only turn reads "Waiting for your details", not "Checked".
- [ ] The turn after submission is verified normally.

Done when: a medical-aid intake runs end to end with keyboard, screen reader, reduced motion
and 16px inputs, and submitting produces verified cards.

---

## 7. AI and prompt integration

- [x] In `src/lib/system-prompt.ts`:
      - [x] one or more missing details: emit one `IntakeCard` with only the relevant fields
      - [x] never guess a detail the card can collect
      - [x] never show product cards before the details exist
      - [x] after submission, call the matching tool with the provided values
      - [x] the card is an input, not a quote; no figures in it
- [x] Engines extended for `adults`, `additionalAdultAges` and `childAges`:
      `medicalSearchSchema`, `householdSchema`, `monthlyPremiumCents`, household
      re-derivation and the property checks all carry them. Adult and child age loadings
      are documented assumptions, not rate-table values.
- [x] Intake card collects `adults`, `additionalAdultAges` and `childAges`.

Done when: "medical aid" with no saved details produces an intake, and submitting produces
a verified comparison.

---

## 8. Quality gate

- [x] `npm run typecheck`
- [x] `npm run lint`
- [x] `npm run build` (passes after `instant = false` on the `/quote` redirect segment)
- [x] `npm run check` (contrast, grounding, engines, summary, pdf, properties, impossible,
      decisions, inline, intake, privacy)
- [x] Add intake checks: field registry validation, dependent step derivation, composed
      message and turn guard. 33 cases in `scripts/intake-check.mjs`.
- [x] Keyboard: Tab order, Enter to advance, visible focus and heading focus on step change
      were verified. The date control is a native date input, so there is no popover to
      close with Escape.
- [ ] Screen reader: the accessibility tree, heading focus, error association and review
      labels were inspected, but no real screen-reader narration was run.
- [ ] Mobile: no horizontal overflow at 320, 390, 768 or 1440, and all visible targets are
      44px except the hidden skip link. The soft-keyboard-open state was not captured.
- [x] Reduced motion: emulation reports `prefers-reduced-motion: reduce`, `MotionConfig`
      follows the user setting, and step transitions take the fade path.
- [ ] Resume: a mid-intake reload restored the stored draft exactly. A mid-answer
      interruption was not reproduced by hand; the resume endpoint and `useChat({ resume })`
      are unchanged and covered by the existing run tests.
- [x] Privacy: answers stay in local state and the draft, income is not in the spec state,
      and the journal redaction passes 6/6.
- [ ] Regression: lock, export, what-if, callback and table view were not re-run by hand in
      this pass; their automated checks still pass.
- [x] Capture 320, 390, 768 and 1440 screenshots in light and dark.
      Files: `design/redesign-2026/quote-desk-{320,390,768,1440}-{light,dark}.png`.
- [x] Design note: this plan plus `design/agent-swarm.md` record the direction, decisions and
      evidence.

---

## 9. Suggested delivery order

1. Phase 1 and 2 as one PR: route consolidation, Geist migration, minimal Gemini-style
   shell, requested removals.
2. Phase 6 and 7 as a second PR: intake card and AI integration, scoped to fields the
   engines can price.
3. Optional third PR: extend the engines for extra adults and dependent ages, then add
   those fields.

---

## 10. Risks

- Geist changes every layout; budget a visual pass, not a class swap.
- Removing the landing removes the only SEO surface; keep the redirect and write desk
  metadata.
- Removing the rail or pinned detail may hide an action; audit each one.
- The engines cannot use adults or dependent ages; do not collect decorative answers.
- Income is sensitive; decide the journal policy before shipping.
- The model can emit an invalid field list; the catalog schema and registry must reject
  unknown ids.
- Intake state is local; a reload needs the draft store, and a run reload needs the journal.
- The Gemini palette is cool and neutral; the catch must still read as a material warning,
  not a generic error, and every pair must pass contrast.
- shadcn ships a default zinc theme, radius and font. Importing it wholesale would create a
  second design system. Every shadcn component must be re-tokenised to this project's CSS
  variables, and no default shadcn stylesheet may be imported.
- Two component libraries for one control is the main consistency risk. Enforce the source
  policy in review: EasyUI first, shadcn only as the fallback, never both.
