# Making QuoteDesk data entry effortless — input methods brainstorm

Date: 30 December 2026 (medical-aid renewal season)
Status: research + brainstorm only. No code changed.
Scope: every place a person types, taps, speaks, pastes or uploads information in
QuoteDesk (ClearCompare SA). The goal is fewer taps, fewer questions and zero
dead ends, without weakening the trust rules (lead with the catch, never invent a
figure or provider, contact is opt-in, mobile and bandwidth first).

Sources inspected: the running code in `src/components/intake/`,
`src/components/IntentBar.tsx`, `src/components/QuoteDrop.tsx`,
`src/components/ImportQuote.tsx`, `src/components/RenewalCheck.tsx`,
`src/components/ui/`, `src/lib/intake.ts`, `src/lib/entry-values.ts`,
`src/components/live/`; shadcn/ui component and AI Elements docs
(ui.shadcn.com/docs/components, /docs/ai-elements); EasyUI component docs
(easyui.site/components); GOV.UK Design System question pages; MDN `inputmode`;
Base UI and React Aria NumberField / DateField references.

---

## 1. The short version

QuoteDesk already has the right input _architecture_: a stepwise intake card

with one question per step, a searchable product picker, money fields with ranges,
quick-count chips, sliders with exact entry, a voice-first composer, local file
import and autosaved drafts. The remaining friction is not missing widgets — it is
that **a person still has to re-express facts they already gave us, in a format
the controls accept, one field at a time**.

The highest-leverage plays, in order:

| #   | Play                                                                                                                                                                                                                                          | Why it matters                                                                                                                                         | Effort |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 1   | **Money input that accepts how South Africans write money** — `R1.2m`, `350k`, `1,200,000`, `5,200`, `R 5 200 p/m`; live formatted echo beneath the field; unit addons (`R` prefix, `/month`, `total`)                                        | Money fields are the most common required input and the current parser rejects common shorthand and comma-grouped pastes                               | S–M    |
| 2   | **"Tell us in one line" + mic inside the intake card** — reuse the existing deterministic `statedDetailsFromText` parser plus role-labelled amount/term parsing; show what was understood as removable chips before anything is priced        | Lets one sentence answer several steps; voice and typing stop dumping the user back into the composer                                                  | M      |
| 3   | **Age instead of date of birth** (default remains DOB, with a visible "priced at age 34" label)                                                                                                                                               | Removes a calendar/date-format wall and collects less personal data; `statedAgeYears` already understands "I'm 40"                                     | S–M    |
| 4   | **Searchable renewal plan picker + carry the letter/quote pattern into intake** — true substring search/grouping for the plan list, and the existing "paste / upload → confirm table" pattern from `RenewalCheck` offered inside `IntakeCard` | It is renewal season now; the plan list is the slowest control in the renewal flow, and the confirm-before-apply pattern already exists and is trusted | S–M    |
| 5   | **Paste a quote (text) into the composer** — a paste tab next to drag/drop in `QuoteDrop`/`ImportQuote`, parsed locally and confirmed field-by-field                                                                                          | A WhatsApp message or email quote is how people actually receive quotes; typing it back is pure rework                                                 | M      |
| 6   | **Visible provenance and cross-session drafts** — "Used from your message / saved on this device" banner with edit, and drafts that survive a tab close                                                                                       | Load-shedding and app switching lose session-only drafts; silent seeding feels like guesswork                                                          | S      |
| 7   | **Quick-fill presets and unknown-answer escapes** — household chips ("Just me", "Me + partner", "Family of 4") and, where the engine already derives it, an explicit "Use 30% of my income (R X)" budget choice                               | Cuts taps on the first questions; gives people who don't know a figure a truthful next step instead of a dead end                                      | S–M    |

Everything else in this document is support for those seven, plus a list of
catalog ideas to skip.

---

## 2. What already exists (do not rebuild)

| Surface              | File(s)                                                                                           | Already good                                                                                                                                                                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stepwise intake      | `src/components/intake/IntakeCard.tsx`                                                            | One question per step, progress bar, Back/Continue, Enter-to-advance, review list with Edit, skip optional, decline, sessionStorage draft, profile + prompt seeding, "Type instead", busy refusal notice, focus management, reduced-motion handling                                                                           |
| Intake controls      | `src/components/intake/IntakeField.tsx`, `IntakeDate.tsx`, `ProductPicker.tsx`, `field-styles.ts` | `R` prefix, decimal keypad, formatted on blur, live range warning; stepper with quick counts + editable number + More; per-child ages with auto-advance; typed DD/MM/YYYY + calendar with keyboard nav; searchable product combobox with icons and arrow keys; yes/no segmented; loan-term preset chips + months/years toggle |
| Composer             | `src/components/IntentBar.tsx`, `ComposerCommands.tsx`, `QuoteDrop.tsx`                           | Autosizing textarea, dictation with opening/listening/finishing phases and tentative preview, live voice, photo capture/OCR, drag-drop + picker (PDF/TXT/CSV, up to 4 files, 5 MB), saved checks, slash/entity commands, reply references, draft persistence + restored-draft prompt, offline outbox                          |
| Live what-ifs        | `src/components/ui/Slider.tsx`, `Stepper.tsx`, `src/components/live/*`                            | Native range + exact numeric entry, big +/- steppers, per-panel session drafts                                                                                                                                                                                                                                                |
| Renewal check        | `src/components/RenewalCheck.tsx`                                                                 | Paste letter text + upload letter/card (PDF/TXT/CSV/image) read on-device, confirm-before-apply table, ±R100/±R500 amount chips, sticky mobile submit                                                                                                                                                                         |
| Prompt understanding | `src/lib/intake.ts` (`statedDetailsFromText`, `statedAgeYears`, `statedDateOfBirth`, …)           | Deterministic extraction of adults, children, child ages, province, DOB, age, creditable cover years; profile and typed words are layered and labelled "Already given" on review                                                                                                                                              |
| Money helpers        | `src/lib/entry-values.ts` (`readRand`, `termOptions`)                                             | Accepts `R`/`ZAR`, plain digits, space-grouped thousands, dot/comma decimals; enforces ceilings                                                                                                                                                                                                                               |

The brainstorm below only adds what these do not cover.

---

## 3. Where entering data still costs effort

1. **The prompt knows more than the card shows.** `statedDetailsFromText` reads
   household facts from the first message, and the card marks them "Already
   given" on review — but there is no upfront "here is what we took from your
   message" strip, and there is no way to give the same sentence _inside_ the
   card. "Type instead" jumps to the composer, which loses the card context.
2. **Amounts deliberately wait for the model.** The comment in `intake.ts` says
   rand figures stay with the model because the role (sum insured vs loan vs
   budget) depends on the product. That is right for the open composer, but inside
   a product-specific step the role is unambiguous, so a deterministic parser
   could fill money and term steps too, with confirmation.
3. **Date of birth is the heaviest required control.** It is a three-part date
   on a phone even when the person just told us "I'm 40"; `statedAgeYears` is
   parsed but an intake answer still requires a date.
4. **`readRand` rejects common money formats.** It accepts `1 200 000` (spaces)
   and one decimal separator, but not `1,200,000` (comma thousands), `1.2m`,
   `R1,2m`, `350k`, `1,2 million`, or a trailing `p/m`. Pasting a number from a
   statement or quote often fails on the first try. The field also shows no unit
   suffix, so "monthly income" and "card balance" look alike.
5. **Long pickers lack true search.** `ProductPicker` filters well but shows only
   labels (no one-line plain-language descriptions) and no recents. The renewal
   check's plan picker is the general `Select`, whose type-ahead only jumps to
   options starting with the typed letter — poor for a long list of scheme + plan
   names.
6. **Document import is attached to the composer, not to the questions.** The
   renewal page already has the best import UX in the app (paste or upload →
   "Check these details" → Use/Dismiss), and `ImportQuote` parses quote files
   locally. Neither is offered from an intake step ("Already have a quote or
   policy?"), and `QuoteDrop` has no paste-text tab for a WhatsApp/email quote.
7. **Voice is absent from structured entry.** The composer's dictation is
   thoughtful, but no intake step has a mic. Spoken money, counts and product
   names would need an echo ("R4 500 — change") so people can correct it.
8. **Drafts die with the tab.** Intake drafts live in `sessionStorage`; there is
   no visible "saved on this device" cue and no resume after closing the tab.
9. **Some required money questions have no "I don't know" path.** Optional
   questions can be skipped; required ones can only be declined. The engine
   already derives a 30%-of-income budget ceiling (`suggestedMonthlyBudgetZar`),
   which could be offered as an explicit, labelled choice.
10. **Keyboard users get Enter, but not much else.** There are no shortcuts for
    choice questions, no command palette, and no visible key hints on desktop.

---

## 4. What the catalogs offer (and what to take)

### shadcn/ui

| Component                                            | What it is                                                                                                                                                   | Verdict for QuoteDesk                                                                                                                                                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Questionnaire                                        | Multi-step questionnaire with single-choice, multiple-choice, **freeform answer**, explicit skip, progress, validation, conditional items, resume, shortcuts | **Adopt the patterns**, not the dependency. QuoteDesk's card already matches the model; borrow the inline freeform answer (one sentence fills several steps), explicit "Skip" wording for optional items, keyboard shortcuts, and resume emphasis |
| Field                                                | Composable label + control + description + error                                                                                                             | **Adapt.** Standardise the label/helper/error rhythm already present in `IntakeCard`/`FieldHint` rather than add a second form system                                                                                                             |
| Input Group                                          | Input with addons, buttons, text prefix/suffix, helper content                                                                                               | **Adopt** for money (`R` prefix, `/month` or `total` suffix), a mic button inside fields, and helper echoes under the input                                                                                                                       |
| Combobox                                             | Searchable select                                                                                                                                            | **Adopt the pattern** for `ProductPicker` descriptions/grouping and the renewal plan picker                                                                                                                                                       |
| Command + Kbd                                        | Command palette + keyboard hint chips                                                                                                                        | **Adopt** a desktop comparison/command palette (`/` or Ctrl/⌘-K) and Kbd hints; mobile keeps the existing `/` sheet                                                                                                                               |
| Prompt Input (AI Elements)                           | Input Group based composer with attachments, submit status, action menu, textarea                                                                            | **Reference** for `IntentBar` parity: attachment chips with remove, paste/drop, status states; no need to swap the component                                                                                                                      |
| Suggestion (AI Elements)                             | Suggestion chips under a prompt                                                                                                                              | **Adopt** for contextual asks and quick-fills                                                                                                                                                                                                     |
| Attachment (AI Elements)                             | File chip with state and remove                                                                                                                              | **Adopt** for QuoteDrop/ImportQuote list (state per file)                                                                                                                                                                                         |
| Model Selector                                       | Searchable dropdown radio list                                                                                                                               | **Adapt** as a "Comparing: Medical aid ▾" scope chip inside the composer, not a model picker                                                                                                                                                      |
| Confirmation                                         | Confirm before a sensitive action                                                                                                                            | **Adopt** for "apply these parsed details?" everywhere                                                                                                                                                                                            |
| Date Picker / Calendar                               | Date input + calendar                                                                                                                                        | Already implemented in `IntakeDate`; combine with the age option below                                                                                                                                                                            |
| Field/Form guidance + native controls                | Forms docs, Native Select, Radio Group, Toggle Group                                                                                                         | Mostly covered by existing `Select`, `Segmented`, `RadioGroup`; keep                                                                                                                                                                              |
| Input OTP, Input, Textarea, Slider, Switch, Checkbox | Standard inputs                                                                                                                                              | Already covered; no change                                                                                                                                                                                                                        |
| Marker, Queue, Plan, Queue/Message etc.              | AI chat chrome                                                                                                                                               | **Skip** unless a concrete conversation need appears                                                                                                                                                                                              |

### EasyUI

| Component                                                                  | What it is                                                                                                                                | Verdict for QuoteDesk                                                                                        |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Prompt Input                                                               | Auto-growing textarea, stop control, attachment chips with drag/drop **and paste**, model picker, **prompt history**, keyboard-first send | **Borrow prompt history and paste-as-attachment semantics**; `IntentBar` already has the rest                |
| Form                                                                       | Modular inputs, selects, checks, radios, switches, animated validation                                                                    | **Reference only**; no second form system                                                                    |
| Combobox                                                                   | Searchable select                                                                                                                         | Same verdict as shadcn Combobox                                                                              |
| Multi Select                                                               | Multi-choice picker                                                                                                                       | **Later/optional**: useful only if we let people pick several products/plans to compare explicitly           |
| Model Picker                                                               | Searchable, grouped picker                                                                                                                | **Adapt** to scheme/plan grouping for renewal and product scope                                              |
| Calendar / Date Picker                                                     | Calendar controls                                                                                                                         | Existing `IntakeDate` is already stronger for SA date input; **skip**                                        |
| Animated File Upload                                                       | Drag/drop, **per-file upload tracking, retry states**, progressive morphing                                                               | **Borrow per-file status and retry** inside `QuoteDrop`/`ImportQuote`; skip extra morph animation            |
| Stepper (multi-step prop)                                                  | Direction-aware step indicator                                                                                                            | **Reference**; `IntakeCard` already has one-question-per-step + progress                                     |
| Command Menu / Spotlight Search / Expandable Search / iOS-style Search Bar | Search entry patterns                                                                                                                     | **Adopt** command palette on desktop; search-first pickers on mobile. Skip spotlight/expand animations       |
| LockInput                                                                  | Input with locked prefix/suffix                                                                                                           | **Adapt** as Input Group prefix/suffix (the built-in `R` prefix already does this)                           |
| SpringSelect / OriginDropdown                                              | Animated selects/dropdowns                                                                                                                | **Skip** unless testing shows the mobile sheet needs it; existing `Select` has type-ahead and a mobile sheet |
| Animated Number Morph                                                      | Animated counting numbers                                                                                                                 | **Skip** — figures should change instantly and legibly, not roll                                             |
| Wave Slider                                                                | Decorative slider                                                                                                                         | **Skip** — existing range + exact entry is clearer                                                           |
| Drag to Confirm                                                            | Slide-to-confirm control                                                                                                                  | **Skip** — adds effort, hurts switch/keyboard users, no trust gain here                                      |
| OTP Input / OTP Card                                                       | One-time codes                                                                                                                            | **Skip** — no phone/OTP gate, by product rule                                                                |
| DrawCheckbox, StretchSwitch, Sheet, Animated Tabs                          | Novel controls/sheets                                                                                                                     | **Skip** (Sheet already exists where needed)                                                                 |

### Other references

- **GOV.UK question pages ("one thing per page")** — validates keeping the
  intake stepwise; the extension is an optional fast path, not a replacement.
- **NN/g web form design** — labels above fields, minimal fields, mobile input
  types, visible progress, inline validation. Use as a review checklist; the card
  already follows most of it.
- **MDN `inputmode` / `enterkeyhint` / `autocomplete`** — `inputmode` and
  `enterkeyhint` are already used; add `autocomplete="bday-day/month/year"` where
  the browser can fill a date, and keep `inputmode="decimal"` on money.
- **Base UI NumberField / React Aria NumberField** — accessible numeric entry
  with prefix/suffix, locale-aware formatting, stepper buttons, min/max and
  keyboard stepping. shadcn has no number field; use this as the semantics
  reference for money fields and slider exact entry.
- **React Aria DateField** — segmented day/month/year entry. Keep typed
  DD/MM/YYYY + calendar for now; revisit only if testing shows DOB typing is the
  blocker (the age option is simpler).

---

## 5. Ideas in detail

Each idea names its files, catalog reference, effort (S ≤ ~1 day, M ≈ 2–4 days,
L > 4 days), and the guardrail it must respect.

### A. Intake: answer more with less

**A1. "Tell us in one line" inside the card (M)**
Put an optional, collapsed sentence field at the top of the card (or on the first
review-less step): _"Type or say it: 'Medical aid for me, my husband, kids 5 and
8, budget R6 500'"_. Extend the deterministic parser in `src/lib/intake.ts` with
role-labelled patterns for the current product's steps:

- amounts: "budget/afford/pay/premium ≤ R…" → budget/contribution fields;
  "earn/income/salary R…" → `monthlyIncome`; "cover/insured/sum insured R…" →
  `sumInsured`; "borrow/loan/bond R…" → `loanAmount`; "owe/balance R…" →
  `cardBalance`; "limit R…" → `cardLimit`; "pay R… a month" → `cardPayment`;
  "chronic/meds R…" → `chronicSpend`.
- term: "over 5 years", "60 months", "20-year bond" → `loanTerm` (months).
- existing counts/ages/province/DOB/age/cover years stay as-is.
  Show a confirmation strip: "We read: 2 adults · children 5, 8 · budget R6 500"
  as removable chips; nothing is priced until the person continues, and every
  value is editable in its own step as today. Reject ambiguity (two different
  amounts for the same role) rather than guessing. Ref: shadcn Questionnaire
  `QuestionnaireInput` (freeform answer per item); EasyUI Form; existing
  `statedDetailsFromText` tests.
  Guardrail: parser only fills fields in the card's own `fields` list; immutable
  provenance ("from your sentence") stays visible on review.

**A2. Mic on structured fields (M–L)**
Reuse the composer's dictation pipeline to add a mic action on money, count, age,
date and product-name steps (and in `RenewalCheck`). After speech, show the
parsed value in the field plus an echo ("R4 500", "two children", "Bonitas
BonStart") and a Change/Retry action; never auto-advance on a speech result.
Spoken money needs a deterministic word-to-number layer (thousand/hundred/`R`,
"four five zero zero" as digits, "point five" decimals) with the same ambiguity
rules as `readRand`; if confidence is low, keep the transcript editable.
Guardrail: typing is never hidden, permission refusal is explained, and there is
always a non-mic path (dictation availability varies by browser/device; treat
this as progressive enhancement, consistent with `docs/research/voice-feedback.md`).

**A3. Age instead of date of birth (S–M)**
Add a secondary action on the DOB step: "I'd rather enter my age". A whole-number
age (18–100) is validated with the same min/max logic; pricing uses `ageYears`
and every surface labels it "priced at age 34 — a birthday this year can change
the premium" where the engine needs that caveat. If the specific product needs
the exact date (e.g. underwriting bands), say so in the helper and keep the date
field instead. Ref: existing `statedAgeYears`; `toolMappings` already map
`dateOfBirth` → `ageYears`.
Guardrail: no silent approximation; the review row states "Age 34 (no date of
birth given)" and `composeDetailsMessage` must not claim a DOB.

**A4. One-screen "Edit all" fallback (S–M)**
Next to "Type instead", add "Edit all details" on the review screen: all steps as
a single labelled form (shadcn Field composition; EasyUI Form as visual
reference) for confident users, keyboard/screen-reader users and people returning
to a draft. Keep the stepwise card as default (GOV.UK one-thing-per-page still
wins for first-time mobile users).
Guardrail: same validators and same draft state; no divergent logic.

**A5. Quick-fill household and product chips (S)**
Above the household questions, or inside the one-line field, offer neutral
shortcuts: "Just me" (adults 1, children 0), "Me + partner" (2, 0), "Family of 4"
— set counts only, then ask for child ages and DOB. For product steps, show the
top options as described cards before search (e.g. "Hospital plan — covers
hospital stays, not day-to-day"), so people who don't know the term "medical
scheme" can tap instead of search. Ref: shadcn QuestionnaireChoice with
`description`; EasyUI Prompt Input suggestion chips. Guardrail: labels describe
what QuoteDesk can actually compare; no invented products or figures.

**A6. Truthful escapes for "I don't know" (S–M)**

- Where the engine already computes a suggestion, offer it explicitly: medical
  aid budget question → "Use 30% of my income (R X)" from
  `suggestedMonthlyBudgetZar`, shown as a labelled choice (never silently
  applied).
- Otherwise show a short "What you can do" helper: skip if optional, compare with
  what is available, or come back with the figure. Do not fabricate a "typical"
  amount.
- For loan term, the preset chips already solve this; for card payment, add one
  plain-language line: "This is what you can afford each month, not the minimum."

**A7. Combine tightly coupled steps where the second value is tiny (M)**

- Children count and child ages: when the count is tapped from a chip, expand
  the age inputs in the same step (one question block, not two screens) —
  or keep separate if testing shows cognitive load rises.
- Loan amount + term: show a live repayment ballpark (engine-backed) under the
  amount and keep term presets on the same screen once amount is valid.
  Measure completion time before/after; revert if error rates rise.

### B. Money and number entry

**B1. Accept real-world rand formats (S)**
Upgrade `readRand` (and `parseRandInput` in RenewalCheck if separate) to accept:

- `R1.2m`, `1,2m`, `1.2 million`, `1,2 miljoen`? (keep SA English: million/m)
- `350k`, `R350k`
- `1,200,000` (comma thousands), `1,200,000.50`, `1.200.000`? (dot thousands is
  ambiguous with decimals — only treat dots as thousands when every group is 3
  digits and a comma decimal is absent; otherwise reject with the existing hint)
- `5 200 p/m`, `R5200pm`, `5200 per month` (strip units for monthly fields)
- leading/trailing spaces from paste, non-breaking spaces, `R` / `ZAR`
  Ambiguity policy: `1,200` is interpreted as thousands only when the figure is
  followed by a group of exactly 3 digits; `1,20` stays decimal-comma (1.20);
  whenever shorthand or separators were used, show the parsed echo "R1 200 000" so
  the person can confirm. Unit-test the full table in `entry-values` tests.

**B2. Live formatted echo + units (S)**
Keep the raw digit string in the input (the current caret rationale is sound) but
render a quiet formatted echo below: type `1200000` → "R 1 200 000" (or
"R 1,2m" when shorthand was typed) with `aria-live="polite"`. Add shadcn
Input Group style suffix addons: `/month` on `monthlyIncome`, `chronicSpend`,
`cardPayment`; `total` on balances/loans/sum insured; `R` stays prefix. Add a
small "Clear" affordance when a value is autofilled.

**B3. Paste-safe inputs (S)**
On paste into any money or numeric field, strip `R`, `ZAR`, spaces, units and
trailing punctuation before validating. Paste of `R 12,500.00` should land as
`12500.00`, not an error.

**B4. Number-field semantics (S–M)**
Adopt Base UI/React Aria NumberField behaviour for money and the slider's exact
entry: ArrowUp/Down steps (R100? keep consistent with field), Home/End, min/max
clamps, select-all on focus (already present), and no spinner chrome. Do not
introduce a native `type="number"` (loses formatting and shows spinners).

**B5. Quick amount chips where they are entry shortcuts, not advice (S)**
For `sumInsured` / `loanAmount` / `cardLimit`, offer round entry chips labelled
as shortcuts ("R100k", "R250k", "R500k", "R1m") — or show them only after the
first digit is typed, as a way to complete the number quickly. Never present
them as "recommended" or "typical".

### C. Pickers and search

**C1. `ProductPicker` upgrade (S)**
Add one-line descriptions to each choice (already loaded in `quoteProducts`
terms/labels can drive a description field), group by category (Medical aid /
Insurance / Credit checks), show recents first (small localStorage list of the
last 3 choices), and make the empty state actionable ("No match — try 'hospital
plan' or 'car insurance'"). Ref: shadcn Combobox + QuestionnaireChoice
description; EasyUI Model Picker grouping.

**C2. Renewal plan picker → searchable combobox (S)**
Replace the long `Select` in `RenewalCheck` with a `ProductPicker`-style
combobox that matches on scheme, plan name and tier, groups by scheme, and keeps
"My plan is not in these tables" as the final option. This is the single
biggest tap-saver in the renewal flow this season. Ref: shadcn Combobox /
EasyUI Combobox.

**C3. Mobile picker sheet for long lists (S–M)**
For pickers with more than ~8 options on small screens, open a bottom sheet with
search pinned at the top and a 44px-row list (the existing `Select` already uses
a mobile sheet — extend that behaviour to `ProductPicker` and the renewal
combobox). Ref: shadcn Drawer/Sheet pattern; EasyUI Sheet visually. Skip spring
animations.

**C4. "Which plan/type?" help for uncertain users (S)**
On medical plan type and insurance type, show a short "Not sure which one?"
disclosure explaining the difference in one sentence each, then re-focus the
picker. Content must come from existing product metadata only.

### D. Paste, upload and photo import

**D1. Paste text into quote import (S–M)**
Add a "Paste a quote" tab/textarea to `QuoteDrop`/`ImportQuote` (and offer it
inside `IntakeCard` as "Already have a quote? Paste or upload it"). Parse
locally, then show the same confirm table pattern as `RenewalCheck`
("Check these details against your quote" → Use / Dismiss → editable fields).
This covers WhatsApp/email quotes that never arrive as files.
Guardrail: read on-device, store nothing, redact identifiers, never apply
without confirmation; server/model never receives the raw document unless the
user chooses a comparison action afterwards.

**D2. Generalise the renewal letter import (S)**
`RenewalCheck` already does paste text + file upload + confirm. Extract/shared
the pattern (not necessarily the code) to intake steps that have a real-world
source: medical aid current plan/contribution, insurance existing premium/sum
insured, loan/card statement balance. The import panel should be reachable from
inside the step ("Use a quote/letter/policy") and from the composer.

**D3. Camera-first capture with per-file state (S–M)**
On mobile, offer "Take a photo" as a first-class action next to file browse
(reuse the composer's photo OCR path). In `QuoteDrop`/`ImportQuote`, show each
file with reading/done/failed status and a Retry action (EasyUI Animated File
Upload semantics; no morph animation). Cap file count/size as today.

**D4. Text selection / share-target paste (S)**
Handle a quote pasted directly into the composer (long text with `R` figures
and a plan name): detect that it looks like a quote/statement before sending it
to the model and offer "Import these details" as a local parse action. Do not
swallow normal questions.

### E. Voice

**E1. Dictation inside intake steps** (see A2). **E2. Spoken-number echo and
correction (M)** — "Actually make it R5 000" as a follow-up while the field is
focused replaces the value after echo confirmation. Reuse the composer's
tentative-word preview pattern so the transcript is visibly editable before it
touches a field. **E3. Voice affordance on the review screen (S)** — "Read my
answers back" is out of scope for now; instead keep review tap-only with clear
labels for screen readers. **E4. Browser/device notes (S)** — dictation support
varies (Safari/iOS vs Android Chrome vs desktop); detect and hide the mic rather
than show a broken button; always leave typing. Ref: `docs/research/voice-feedback.md`.

### F. Composer, commands and keyboard

**F1. Context scope chip inside the composer (S–M)**
Show "Comparing: Medical aid ▾" (or the active product) near the textarea when a
product context exists, open a searchable list on tap, and clear the scope when
the user asks something else. Adapts shadcn Model Selector / EasyUI Model Picker
to product scope. Guardrail: changing scope does not silently drop saved answers;
it starts a new ask or asks the person.

**F2. Suggestion chips that reflect what is missing (S)**
Under the composer on the empty state and after a comparison, show 2–3
contextual asks ("Add my partner to this medical aid", "What if I pay R1 000
more on the card?"). Ref: shadcn Suggestion; existing `NewChatSuggestions`
already does static examples — make them state-aware.

**F3. Command palette and key hints (S–M)**
Extend `ComposerCommands` with a desktop palette (Ctrl/⌘-K or `/`): jump to
saved checks, recent comparisons, product asks, "Import a quote", "Check
renewal". Show Kbd hints next to key actions; focus the composer on `/`. Mobile
keeps the existing `/` sheet. Ref: shadcn Command + Kbd; EasyUI Command Menu /
Spotlight Search (visual reference only).

**F4. Prompt history and paste handling (S)**
Add a small history of the last N sent asks in the composer (localStorage,
clearable) and treat paste events into the composer as attachments when the text
is long/file-like, otherwise normal text. Ref: EasyUI Prompt Input.

**F5. Keyboard-first intake (S)**
Number keys pick choices when a step has 2–5 options (Yes/No, quick chips),
Backspace/Alt+Left goes back, Enter advances; show a subtle `1`, `2`, `3` hint on
desktop only. Ensure it never conflicts with typing in inputs (ignore when a text
field is focused). Ref: shadcn Questionnaire shortcuts.

### G. Persistence, resume and provenance

**G1. Visible autosave + cross-session draft (S)**
Persist the intake draft to `localStorage` with a timestamp and expiry (e.g. 7
days), keeping sessionStorage semantics unchanged; show "Saved on this device"
with a Clear link. On return, show a resume prompt ("Pick up your medical aid
details?") instead of silently restoring; declining clears. This directly
addresses load-shedding and tab eviction. Guardrail: local-only, no PII sent to
analytics, and a visible delete.

**G2. Provenance banner (S)**
At the top of an intake card that was seeded from a message or profile, show
one line: "We filled some answers from your message and details saved on this
device" with "Review" and "Start fresh". Mark each seeded row with its source
("from your message", "saved detail", "your age — no date of birth"). This
turns silent inference into a trust feature. Ref: existing "Already given" /
"Saved in your details" logic in `IntakeCard`.

**G3. Resume where the person left (S)**
When a draft resumes, land on the first unanswered step (not step 1) and toast
"Picked up where you left off". Composer draft restore already exists as a model.

### H. Live what-if panels

The live panels are already the lowest-friction input surface (range + exact
entry + steppers). Small wins only:

- keyboard step size hint on the slider exact field, and formatted currency in
  the numeric entry (B2/B4);
- a Reset to starting value and "Compare with saved" chip once a draft changes;
- no animated number morphs; figures should update instantly and legibly.

---

## 6. Suggested sequencing

### Now (this renewal season) — S/M, low risk, high visibility

1. **B1 + B2 + B3** money format acceptance, formatted echo, unit addons.
2. **C2** searchable renewal plan picker.
3. **A3** age-instead-of-DOB (with engine check and labels).
4. **G1 + G2** visible autosave, cross-session draft, provenance banner.
5. **A5** household quick-fill chips (counts only).
6. **D4/F4** paste detection + prompt history.

### Next — M, build on the above

7. **A1** "Tell us in one line" inside the card (with role-aware amount/term
   parsing and confirmation chips).
8. **A2/E1** dictation on intake fields with echo confirmation.
9. **D1 + D2** paste-a-quote and shared import/confirm pattern inside intake.
10. **C1 + C3** picker descriptions, grouping, recents, mobile sheet for long
    lists.
11. **A4** one-screen "Edit all" fallback.
12. **F1 + F3** composer scope chip and command palette/Kbd hints.
13. **A6** truthful "I don't know" paths using existing engine suggestions.

### Later / test first — L or uncertain value

14. **A7** merge coupled steps; measure error and completion time.
15. **E2** spoken corrections.
16. **A1 extension** to more natural-language phrasing beyond deterministic
    patterns (keep confirmation; never let the model silently fill figures).
17. **D3** camera-first capture with per-file states if mobile usage justifies.
18. **C4 / Multi Select** only if plan/product uncertainty shows up in testing.

---

## 7. Skip list (and why)

- **Drag to Confirm, OTP inputs/cards, LockInput, StretchSwitch, DrawCheckbox,
  Wave Slider, Animated Number Morph, SpringSelect, OriginDropdown, animated
  number counters** — novelty that adds effort or visual noise; conflicts with
  trust-first, bandwidth, reduced-motion and "lead with the catch".
- **Replacing the stepwise intake with one giant form** — GOV.UK's one-thing-
  per-page evidence and the current card's focus handling beat it for first-time
  mobile users; the "Edit all" view is a fallback, not the default.
- **Free-text-only chat for money** — validators, ranges and formatted echoes
  prevent costly mistypes; keep free text as a fast path that fills structured
  fields, not as the only way to enter a figure.
- **"Typical" or "recommended" amounts** — would violate the never-invent rule;
  only engine-derived suggestions with visible assumptions are allowed.
- **Contact/OTP gating** — explicitly against product rules; skip all OTP
  components.
- **New UI dependencies** — shadcn/EasyUI are pattern references here; any new
  dependency must clear `scripts/agent-text-check.mjs` and the bundle budget.

---

## 8. Guardrails for every idea

- Lead with the catch and never hide a fee/excess; parsed or prefilled values
  must be visible and editable before pricing.
- Never invent figures, providers, plans, hospitals or rates. Suggestions from
  the engine are labelled with their assumption; parser output is labelled with
  its source.
- Local-first for documents, quotes and letters; redact identifiers; no uploads
  unless the person chooses a comparison action.
- Mobile: 16px body minimum, 44px targets, no hover-only affordance, numeric
  keypads, no layout jump above the keyboard, works on slow connections.
- Accessibility: labels, `aria-describedby`, live errors, focus management,
  reduced-motion, keyboard paths for every new control.
- Cards remain part of the conversation flow; a new input mode is a small
  affordance inside the card/composer, not a new panel or chrome.
- No dead end: every "I don't know", parse failure, permission denial or empty
  search offers a next step (type it, skip, use a preset, compare what is
  available).

---

## 9. How to validate

- Unit tests for the money parser table (formats above, ambiguity cases,
  ceilings) and for role-aware sentence parsing (including refusal on ambiguous
  amounts).
- Existing e2e flows: add tests for paste-format money, age-only pricing label,
  one-line fill → confirmation → edit, resume draft after reload, renewal plan
  search, paste-quote confirm.
- Measure: taps/keystrokes to complete each product intake, time-to-first-price,
  error rate per field, drop-off per step, on a mid-range phone and a slow 3G
  profile.
- Visual review at desktop, tablet and phone sizes for every changed surface
  (per AGENTS.md), including keyboard-open states and the 320px floor.

---

## 10. Open questions

1. Does every engine accept `ageYears` without a DOB, and which products legally
   or actuarially need the exact date? (Check `toolMappings` and rate tables
   before shipping A3.)
2. How many plans are in `MEDICAL_PLANS`, and is scheme + plan + tier enough for
   the renewal search to match letters reliably?
3. Should intake one-line parsing accept amounts only when the step's product
   context is known (recommended), or also in the open composer (risky — keep
   amounts with the model there)?
4. Is `localStorage` for intake drafts acceptable under the privacy stance, and
   what expiry/clear UX is needed?
5. Which dictation engines are available on the target device mix (iOS Safari,
   Android Chrome, desktop Chrome/Edge), and what is the fallback message?
6. What does the current e2e suite already cover for renewal import and
   QuoteDrop, so new tests extend rather than duplicate?
