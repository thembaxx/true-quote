# Onboarding redesign: illustrated explainer, optional figures last

Researched 2026-12-13. Reference design: Squint `d_l7vya80c9hdu`
("Illustrated Onboarding Screens", Seyi 777, video, 1080x702).
Rule for this research: every received claim was treated as false until a
primary source or this codebase proved it. Vendor statistics that could not
be traced to a primary study are marked unverified and were not used.

## 1. What the reference actually is

Three phone screens shown side by side in one 8s scene. Left: keyring
illustration (coin, wallet, gem, key), "All your digital assets in one
place", black CTA, small footer line. Centre: a flower/sun/cloud form that
morphs in place, "Bring your mind to where you want to be", blue CTA.
Right: a group-of-people illustration, "Explore local events in your
area", black CTA. A close affordance sits top right. Motion starts busy,
then settles: elements draw in over about 0.5s and morph in place rather
than sliding, then a long hold.

Reusable qualities, independent of its marketing copy:

- One idea per screen, illustration carries the meaning, headline is one
  short line, body (if any) is shorter than the headline.
- The three screens read as one system, not three unrelated cards.
- Motion is in-place and settling, not travel for its own sake.

Not reusable here: account-creation CTAs ("Create wallet", "Get started")
per screen, stock 3D illustration, and claims the product cannot cash
("all your digital assets in one place"). QuoteDesk has no account to
create, and its claims must be provable from the rate tables.

## 2. Hypotheses tested, assumed false

### H1: "A feature carousel raises activation." Verdict: unsupported.

NN/g's mobile onboarding analysis (Kendrick, 2020) concludes: skip
onboarding whenever possible; put most users straight into the interface;
reserve dedicated flows for complex apps with unique interaction patterns
or apps that need user information to tailor the experience. QuoteDesk is
borderline on both counts (a novel generative UI, and tailoring figures),
which justifies a short orientation, not a tour.

NN/g's mobile tutorials study is stronger evidence against passive tours:
participants who read tutorials on simple apps showed no advantage in
success rates or task times versus participants who skipped (mean times
93.49s vs 85.17s, not statistically significant), and rated the apps as
harder to use (ease 4.92 vs 5.49 on their scale). Reading a tour made the
product feel more complicated without making anyone faster. Those apps
were simpler than QuoteDesk, so the result does not forbid orientation
here; it does forbid spending orientation before any doing.

Popular vendor numbers ("78% abandon tours by step three", "63% skip
after three screens") circulate without a traceable primary study in the
sources retrieved. Treated as unverified, not used.

### H2: "Illustrations help people understand." Verdict: only when they teach.

The seductive-details literature (Mayer's coherence principle; meta-analysed
by Sundararajan and Adesope, 2020) finds that interesting but
learning-irrelevant decoration can reduce comprehension. An illustration
earns its place here only if it teaches the card vocabulary the user is
about to meet: a question going in, priced cards coming back, the catch
banner on the front card. That is the design used. Abstract blobs and
people waving teach nothing and were rejected, including copying the
reference's imagery.

### H3: "Ask for their information up front, on the last page." Verdict: last and optional, or not at all.

Two independent lines converge. First, the codebase rule: never ask a
detail that changes no figure (intake spec, `design/onboarding-flow.md`
section 5.2). A generic profile (name, contact details, preferences with
no engine behind them) fails that rule and POPIA's minimality condition
(section 10: personal information may only be processed if, given the
purpose, it is "adequate, relevant and not excessive"). The only
information onboarding may ask for is calibration the engines price:
category, baseline figures, catch emphasis. That already existed; the
redesign reorders and frames it, it does not add fields.

Second, timing: information asked before any value is experienced is pure
friction, and the previous flow made it mandatory on steps 1 and 2 before
the user could see or skip. The redesign makes the figures page last,
prefilled with the example defaults (so leaving it untouched is a valid,
honest path), and keeps the skip-to-free-text exit visible on every screen.

### H4: "Say the information does not leave the device." Verdict: false as stated. Reworded.

Audited in this codebase (`src/app/page.tsx`, `src/lib/onboarding.ts`):

- Calibration is stored in `localStorage` on completion. True.
- Completion also writes the calibration into the URL query string
  (`calibrationToSearchParams` via `history.replaceState`), so a copied
  or shared link carries the figures off the device.
- Completion then dispatches `onboardingPrompt(calibration)` (household,
  amounts, catch phrases) to `/api/generate-ui`. The figures leave the
  device in the comparison question itself, by design, because the
  engines must price them.

So the literal claim would be false at the moment of finishing, and trust
copy that is false is the one failure this product cannot afford. The
shipped wording states the exact boundary instead: kept on this device
until a comparison is run; running one sends the figures in that question;
a shared link carries them too; no account or phone number is asked.

If a literal on-device guarantee is ever required, the mechanics must
change first: save-only completion (fill the composer, never dispatch),
no URL snapshot, and a decision about what the saved figures then do.
That is a product behaviour change, not a copy change, and it was not
smuggled into this redesign.

### H5: "Rich illustration is free." Verdict: false for this audience.

A4AI's affordability work is dated (its South Africa figures rest on 2014
income data: 1GB at 1.48% of "average" monthly income, but 6-19% for most
South Africans once actual incomes are used). The direction, that averages
hide majority cost, corroborates what the repo already assumes: design
for metered data and low-end phones. Current Rand prices could not be
verified from a primary source in this pass and are not quoted. The
operational consequence does not need a price: inline div/SVG illustration
costs zero extra requests, while raster or video illustration (the
reference is a video) costs every first-time visitor data before any
value. The collage follows the existing `EmptyCollage` precedent: shapes
and bars, no invented figures, token colours only.

### H6: "English text plus pictures covers everyone." Verdict: unproven.

English is not the majority home language in South Africa (Census 2022,
Stats SA), so onboarding copy stays short, plain, and free of idiom, and
the illustration must reinforce the words rather than replace them. No
localisation claim is made; the illustration is decorative
(`aria-hidden`) and all meaning survives with it hidden, with reduced
motion, and on short screens (it hides below 700px viewport height, like
the footer summary already does).

## 3. What shipped

Same dialog, same three steps, same storage, metrics, focus handling and
blur budget (plans/023). Only order, explanation, and honesty changed:

1. **Explain and pick.** Headline "Side-by-side quotes, catch first.",
   subtext naming the four comparisons and the pricing promise, the
   question-to-cards collage, then the existing category rows under
   "Start with one". Explanation is fused with the first action instead
   of preceding it, per H1.
2. **Catches (optional).** The former step 3. Picking nothing is complete;
   every card still leads with its own catch.
3. **Their figures (optional, last).** The former step 2, preceded by the
   boundary notice in section H4 above. Defaults are the entry-chip
   baselines, so finishing untouched runs the example figures. The skip
   to the free-text prompt remains on every screen.

Rejected alternatives: prepending two or three passive explainer screens
(H1, adds taps before value); a one-page merged form (category-dependent
controls plus catch options on one 320px screen is a scroll trap and
breaks the one-question-per-screen intake pattern); collecting identity
or contact details (H3); raster illustration (H5); the literal
"does not leave the device" claim (H4).

## 4. Measurement and open decision

The local funnel counters (`shown`, `step1`, `step2`, `step3`,
`completed`, `skipped`) now read: explainer-and-category viewed, catches
viewed, figures viewed, finished without dispatching versus skipped. No
new data leaves the device, and no answers are counted. Drop-off between
step 1 and step 2 is the signal to watch: if most people who pick a
category never reach the figures page, the figures page should shrink
further, not the explainer grow.

Open decision for the product owner: whether completion should ever
become save-only (figures truly never leave the device until a separately
tapped run). That reverses the deliberate "finishing dispatches on the
tap" behaviour and its tests, so it needs an explicit call.
