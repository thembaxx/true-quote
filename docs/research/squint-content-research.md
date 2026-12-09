# Squint (squint.to): content, design and motion research

Date: 2026-12-09. Sources are squint.to itself, fetched 2026-12-09: homepage
HTML and CSS, rendered pages in a real browser (gallery, a design detail page,
the Motion category, the Duet sorter), `/mcp`, `/about`, `/help`, `/privacy`,
`/terms`, `/contact`, `/duet`, and `sitemap.xml` counted in the browser.
Claims marked "Squint says" are the site's own copy, not independently
verified. JS driven constants (drag physics inside Duet) are noted as
inferred where CSS does not expose them.

## 1. What Squint is

Title and meta description, verbatim: "Squint · Design gallery your AI agent
learns your taste from" and "Squint is a curated gallery of web, mobile,
branding and motion design. Save what you love, and your AI agent learns your
taste through MCP" (homepage HTML head).

`/about` states the positioning in one sentence: "A design gallery your AI
agent can learn your taste from. Find what you like, keep it, and let your
agent build with it." The five things to do there: Explore, Collections,
Duets, your own designs, your agent. Closing line: "Free, and private by
default."

It is not a marketing site with a gallery attached. The gallery is the site:
the homepage is a full-bleed masonry grid of design posts under a slim
search nav, with no hero copy at all. The product pitch (MCP, taste) lives on
secondary pages. That inversion is the first content lesson: the content is
the argument.

## 2. Content inventory

`sitemap.xml` (counted in-browser, 2026-12-09): 869 URLs total. 861 are
design pages under `/image/d_...`, and 8 are static pages: `/`, `/mcp`,
`/duet`, `/help`, `/about`, `/contact`, `/privacy`, `/terms`.

Design pages by lastmod date: 2026-11-27 (21), 11-28 (24), 11-29 (40),
11-30 (100), 12-01 (196), 12-02 (64), 12-03 (72), 12-04 (45), 12-05 (67),
12-06 (89), 12-07 (85), 12-08 (41), 12-09 (17). So the catalogue is young (13
days of sitemap history), published in daily batches, newest first in the
feed. The homepage grid is sorted newest first by default.

### 2.1 Static page content

- `/about`: positioning sentence, then Explore, Collections, Duets, uploads,
  agent, maker credit, then the free and private statement. Two calls to
  action: "Start exploring" and "Connect your agent".
- `/help` ("How can we help?"): grouped FAQ: Getting started, Duets and
  taste packs, Connect your agent, Account and privacy, Credit to makers.
  Facts worth noting: saving needs an account, browsing does not; uploads up
  to 20 at a time, pictures to 10 MB, videos to 20 MB; grid columns 3 to 6
  are a user preference; Duet controls are drag left to keep, drag right to
  pass (help text), hold Space to zoom, arrows to keep/pass, Backspace to
  undo; finishing a Duet gives a taste card (kept designs, mood line, top
  tags, palette), saved as a collection named after category and day.
- `/mcp` ("Give your agent taste"): the pitch page. What the agent reads:
  Collections, Duets, Taste packs. Example prompts shown as chips:
  `get_taste_pack`, `find_similar`, `search_explore`, `create_collection`.
  Squint says agents see video motion as a grid of frames about every half
  second (up to 24, each with its time), close-ups of high-change moments,
  and notes on pace, easing, holds, cuts, direction and colour. Safety copy:
  "Only on your word", "Private stays private", "No API key to leak. Log out
  everywhere in Settings and every agent is disconnected."
- `/privacy` (last updated December 2, 2026): operator is Shaigexp LLC,
  Albuquerque, NM. Email code sign-in (6 digits, hashed, 10 minutes),
  sessions 30 days, PostHog analytics with consent gating in the EU/EEA/UK,
  Cloudflare hosts and runs the AI that reads pictures and videos, no ads,
  no sale of data, collections and Duets private by default, account
  deletion removes uploads except Explore-approved ones.
- `/terms` (last updated November 30, 2026): free service, 13 plus accounts,
  upload licence limited to running the service, Explore designs belong to
  makers and saving grants no rights, DMCA agent registered (DMCA-1087877),
  agents act only after explicit Allow and cannot delete collections or
  change accounts, New Mexico law.
- `/contact`: name, email, message form, plus a pointer to Help. Nothing
  else, no fake addresses.

### 2.2 The gallery content model

Rendered homepage (browser snapshot) shows, per design: a poster image or
video in a variable-aspect card, the maker handle on hover, and a Save
button. Card titles (first screen, newest first) include: "Phone number
input with flag", "Halftone team cards", "File upload progress card",
"Glowing gradient figure", "AI workflow editor canvas", "Path menu
interaction but in Messages", "Branded 3D book asset", "Website Template",
"3D photo memories timeline", "Order tracking app with live route map",
"Button Film Peel", "Glass Mobile Dashboard", "Interactive Bill Setting",
"Radial layer controls menu", "Porch studio dashboard", "Floating Preview
Chips", "Soundré Website Loader", "CD Player", "Grinta Luxe Branding",
"Henry Labs", "Visual diffs version navigator", "SANROK studio site",
"Context usage widget", "WebGL Mobile Gallery", "Illustration and Logo
Motion", "Textile Example", "Chat Layout and Header Navigation Interaction",
"Calendar and Checkbox Interaction", "Progress and Progress Bar
Interaction", "Button and Gamification Interaction".

Categories (footer Explore links and the Duet picker): Branding, Web,
Mobile, Motion, Illustration, Posters, Print. The footer omits Print; the
Duet picker and `/about` include it. The Motion category page ("Showing
results in Motion") lists interaction-led titles: "Glass Mobile Dashboard",
"WebGL Mobile Gallery", "Chat Layout and Header Navigation Interaction",
"Calendar and Checkbox Interaction", "Drag and Drop and File Upload
Interaction", "Checkout and Payment Interaction", "Button and Loading
Interaction", "Analytics Chart and Button Interaction", "AI Spreadsheet
Fill", "Response Bar Interaction", "3D Card Effect", "Playing with cards",
"Stepper interaction", "Make it pop 002", "Wireframe box rotation", "Drag a
file into the notch", "Snooze button micro-interaction", "Look through the
glass text reveal", "Animated status icons with counters", "Voice agent orb
with state switcher", "Helix Type Animation", "Cloudflare Icon Set",
"Animated Clock", "WebGL Explorations".

Discovery: search by words, tag or maker, a filter dialog (category, maker,
tag, format, source), sort by newest or most saved, 3 to 6 grid columns.
Each design page shows the work large, "title by @maker", maker linked to
the original post, and a "More like this" rail of Save-able cards. Sampled
detail pages (rendered, 2026-12-09):

- `/image/d_bx9dec18ozk8`: "Phone number input with flag", by
  @ozkanhancioglu. Poster at `/media/designs/d_bx9dec18ozk8/poster.jpg`.
  More like this: @nitishkmrk, @val_soonafter, @mikkmartin, @eujinco,
  @ArthurMonnet.
- `/image/d_bx9dec17srk7`: "SANROK studio website", by SANROK. More like
  this includes @SANROKstudio twice, @michaelmicasso, @JordanMenashy,
  @nocodePreston, @joaopaulots.
- `/image/d_oo5re0ffgrpz`: "Icon for a photography app", by _bgian. Poster
  uses `media.jpg` instead of `poster.jpg`, so stills and video posters use
  different files.

Makers are first-class content: the homepage source embeds a makers
directory (id, name, handle, avatar under `/media/makers/<id>/avatar.jpg`
or `.webp`, sized `?size=face`). Every design names its maker and links to
where it was first posted (help and terms both stress this).

Content creation: press plus in the top bar, upload pictures/videos or
paste a link (20 at a time, 10 MB images, 20 MB videos). Squint auto-fills
title, maker and category from the media (its AI reads each picture once,
per the privacy page), the user can edit them, and "Suggest for Explore"
puts the upload through human review before it appears publicly. Unsuggested
uploads stay private to the owner.

### 2.3 Duet content: the taste sorter

Rendered flow, 2026-12-09. Step one, headline in two registers: "What are
you making?" (white) over "Pick one to start." (muted), then seven category
cards: Web, Mobile, Branding, Motion, Illustration, Posters, Print.

Picking Motion triggered a full-screen transition I captured in a
screenshot: the page blurred and darkened while a ring of short white
strokes burst outward (the picked card zooming with a particle trail, the
CSS `duet-zoom` layer with a 24px backdrop blur veil). It lands on the board:

- Header: "DUET / MOTION", headline "Keep what you love." (white, blur
  reveals in) over "Blur the rest." (grey #5c5c5c), hint "Hover an image
  and press Space to zoom it." with a gold Space keycap.
- A 3 by 2 grid of design cards (Motion picks shown: Wireframe box
  rotation, Drag a file into the notch, Snooze button micro-interaction,
  Look through the glass text reveal, Animated status icons with counters,
  Voice agent orb with state switcher), each button labelled for assistive
  tech with its controls ("Left arrow keeps it, right arrow passes, hold
  Space to see it large").
- Footer: big KEEP with a two-digit count (00), a Finish pill (disabled
  until at least one keep), PASS. Dragging a card lifts it (scale 1.0968,
  deep shadow), leans the board (KEEP side brightens, PASS dims to #3a3a3a,
  and vice versa), and flying cards animate to the keep/pass side. Each keep
  leans the next dealt set toward it.
- Finish produces the taste card: a physical 3D slab (340 by 470 stage,
  perspective 1200px, tilt on drag, flip to back) carrying the kept designs,
  a mood line, top tags, a palette (swatches with hex codes), and a colour
  picker (preset picks plus a hue slider) that re-tints the slab. Saving
  keeps the Duet as a collection named category plus day. Sharing offers
  size and backdrop choices and copy link, post on X, save as video or
  image; the share view animates the slab and the kept cards flying into
  place (CSS `@property --ar` aspect animation, flyers with `will-change`).

### 2.4 Voice

Short declarative sentences, second person, no hype adjectives. Headlines
are one claim: "Give your agent taste.", "It looks. You decide.", "Keep
what you love. Blur the rest.", "Free, and private by default." Privacy and
consent are copy, not fine print: "Private stays private", "Only on your
word", "new collections start private". Legal pages are written in the same
plain voice ("The rules for using Squint, in plain words."). For True Quote
this matches our own publishing instinct, it is not a voice transplant, it
is confirmation that plain beats clever here.

## 3. Design system (verified in shipped CSS)

Tokens from the single stylesheet (`/_next/static/chunks/0a33oah9j4_qs.css`):
`--bg:#000`, `--surface:#1b1b1b`, `--surface-hover:#262626`,
`--text:#fff`, `--text-muted:#7a7a7a`, `--text-placeholder:#9a9a9a`,
`--card-outline:#ffffff1a`, `--avatar:#7faaab`, glass:
`--glass-bg:#1e1e1e99` (or lab equivalent), `--glass-blur:blur(50px)`,
`--glass-fill:#ffffff14`, hover `#ffffff24`, `--glass-line:#ffffff1f`.
One easing token governs almost everything: `--ease-out:cubic-bezier(.2,.7,.2,1)`.
Fonts: Geist Sans variable and Geist Mono variable (`font-display:swap`,
weight 100 to 900). Base body text is 12px/16px, but interactive text (nav,
buttons, inputs) is 16px/20px. Cards radius 24px, modal 32px, pills fully
round. Focus is a 2px white outline offset 2px everywhere.

Layout: sticky 80px nav (logo and links left, centred 300px search pill,
right cluster: Duet button, grid menu, import, avatar). The gallery is a
flex row of columns (`.grid` > `.grid-col`), each column a vertical stack,
cards `content-visibility:auto`, 16px gaps, 24px page padding (16px under
520px). Column count is a user setting (3 to 6) with a little animated
tile preview in the grid menu and a rolling number readout on the slider
knob.

## 4. Motion inventory (exact values from CSS)

- Card entrance (gallery, collections, skeletons): `card-in .7s
  var(--ease-out) both`, delay `calc(var(--i) * 60ms)`, from opacity 0 and
  translateY(12px). Index-capped stagger, no JS.
- Card hover: overlay gradient fades in `.22s`, buttons rise from
  translateY(-4px) to 0 over `.26s var(--ease-out)`, press scales to .92.
  Every hover rule is duplicated for `:focus-visible` and
  `:has(:focus-visible)`, so keyboard users get the identical reveal.
- Loading: skeleton cards with real aspect ratios (1/1.25, 1/0.66, 1/1.33
  and so on) in the same column layout, shimmer sweep `1.6s ease-in-out
  infinite` (linear gradient translateX -100% to 100%). Unloaded images get
  the same shimmer over the surface colour.
- Nav swap (gallery to design page): two nav layers cross-fade, outgoing
  children translateY(-64px), incoming from translateY(64px), over `.42s
  cubic-bezier(.22,1,.36,1)`, children staggered 30ms apart (nth-child
  delays 30ms and 60ms), with visibility flips so it is screen-reader and
  tab-order correct. This is pure CSS state, class `is-browsing`.
- Popovers (grid menu, share, menus): origin-aware scale from .98 and
  translateY(-6px), opacity `.16s`, transform `.22s var(--ease-out)`,
  box-shadow `0 24px 64px #0006`. Pickers scale from .97 with
  `transform-origin:50% 100%` when they grow upward from a toast.
- Modal: overlay `.2s`, panel from translateY(12px) scale(.97) over `.32s
  var(--ease-out)`, shadow `0 24px 80px #00000080`, radius 32px.
- Toast (save confirmation): wrapper rises 16px over `.28s`, optimism
  `.32s` on open, thumb, label, a pill that opens the collection picker
  (chevron rotates 180deg), divider, Undo. Picker rows 52px, selected row
  filled glass.
- Buttons everywhere: `transform .16s var(--ease-out)` plus background
  `.16s`, active scale .95 (small icon buttons .92). Switch knob `.24s`
  travel 20px, track white when on.
- Duet: headline word one rises `.56s` (translateY 12px to 0), word two
  unblurs `.9s` delay `.14s` (blur 12px to 0), hint rises at `.32s`.
  Category cards and board cards deal in with `duet-deal .62s` delay
  `calc(.22s + var(--k) * 45ms)`: opacity 0, blur(6px), translateY(18px),
  scale(.94). Exit `duet-away .42s`: opacity 0, blur(8px), translateY(-10px).
  Returned cards `duet-return .46s` from blur(8px) scale(.86). Hovered
  board card scales 1.03 (`@media (hover:hover)` only), grabbed card scales
  1.0968 with `0 30px 60px #0009`. Keep/pass counters roll vertically
  (`duet-num-in .32s`, translateY 8px or -8px by direction). The taste slab
  tilts in 3D under the pointer/drag (`transform-style:preserve-3d`,
  `perspective:1200px`, `will-change:transform`), face at translateZ(7px)
  with a 14px slice beneath, grain from an inline SVG feTurbulence data URI
  at `mix-blend-mode:overlay`, sheen radial at `--sx/--sy` pointer
  position, slab colour animated via registered `@property --slab .52s`.
  Hue slider reveal uses clip-path inset animation `.42s` from a 28px pill
  to full width.
- Reduced motion: `@media (prefers-reduced-motion:reduce)` kills all
  transitions and animations globally, shimmer included, nav swap duration
  to 0s, with one deliberate exception: the name-field caret keeps blinking
  (it is a text cursor, not decoration).

Not verified: the drag spring constants (velocity thresholds, projection)
live in JS, not the stylesheet, so I am not quoting numbers for them.
Inferred from behaviour only: cards follow the pointer 1:1 while grabbed
(`cursor:grabbing`, `touch-action:none`).

## 5. What transfers to True Quote

Constraint check first: the tool and component surface is frozen
(`docs/PRODUCT_GOAL.md`, frozen-surface block, enforced by
`pnpm check:freeze`), contact stays opt-in, 16px body minimum, 44px
targets, no hover-only affordances, no invented figures. `motion` is
already on the allowlist in `scripts/agent-text-check.mjs`, so none of this
needs a new dependency.

### Borrow now (no surface change, inside existing components)

1. **Caps-stagger card arrival.** Squint staggers `60ms` per index. Our
   `src/lib/motion.ts` already states "Stagger 40ms per item, maximum six
   items" but `ProductComparisonCard` (`src/components/cards/ProductComparisonCard.tsx`)
   animates with `spring.gentle` and no per-rank delay, so a deck lands as
   one slab. Add `delay: rank-based index * 0.06`, capped at index 6, using
   the existing `rank` prop (fall back to registration order in
   `SectionGrid`). Reduced motion already collapses to opacity only.
   Visual result: the deck deals in like Duet cards, cheapest first.
2. **First-screen blur reveal and dealt chips.** `EmptyState`
   (`src/components/EmptyState.tsx`) has `WordReveal` on the headline only.
   Add Squint's two-register treatment: subline "Ask once. Compare medical
   aid, cover and loans." unblurs (`.9s`, delay `.14s`, blur 12px to 0,
   ease.out from `motion.ts`), and the three suggestion chips deal in
   (`duet-deal`: blur 6px, translateY 18px, scale .94, `.62s`, delay
   `.22s + k*45ms`). It keeps the existing container stagger; this replaces
   the plain rise. Reduced motion: blur and rise are movement-adjacent, the
   global CSS already collapses them, keep the JS side opacity-only.
3. **Save toast with undo.** Squint's save toast (thumb, "Saved to
   Unsorted", picker pill, Undo) is the single best feedback pattern on the
   site. True Quote saves silently (`saveQuote` in `src/app/page.tsx`)
   except a count pop in `DeskHeader`. Add a transient solid-shell toast
   above the composer: provider tile thumb, "Kept. Find it under Compare",
   Undo button, auto-dismiss, `role="status"`. Solid shell, not glass:
   figures stay legible and low-end GPUs skip the blur. This is chrome, not
   a new catalog component, so the freeze is untouched.
4. **Rolling counters for counts and the pinned figure.**
   `duet-num-in .32s` (translateY 8px, direction-aware) for the saved-count
   badge in `DeskHeader` (replace the scale pop keyed by count) and for the
   `PinnedVerdict` figure when the annual headline changes. Keep the
   `CountUp` accessibility contract: final string in tree, frames hidden.
5. **CSS shimmer skeletons.** Replace the per-skeleton looping `motion.span`
   in `src/components/ui/Skeleton.tsx` with one shared CSS keyframe like
   Squint's `sk-shimmer` (1.6s sweep, disabled under reduced motion).
   `ResultSkeleton` already mirrors card anatomy and aspect ratios, which
   is the right model; this just removes a JS animation loop per block.
6. **Hover equals focus, mechanically.** Squint duplicates every hover
   reveal under `:focus-visible`. Audit our hover-only affordances
   (`PinnedVerdict` arrow slide, header button colour changes) and mirror
   them under `focus-visible:` so keyboard and touch get the same story.
   Cheap, and it closes a real gap against our own no-hover-only rule.

### Borrow with adaptation (phase 2, still no new catalog surface)

7. **The receipt as a slab.** The taste card makes a digital decision feel
   like a physical object you can tilt, flip and share. Our `Receipt`
   (`src/components/receipt/Receipt.tsx`) is the same instinct in paper
   form. Adapt, do not copy: keep the paper on solid shell, add the SVG
   grain overlay (inline data URI, no asset cost) and a pointer sheen only
   under `@media (hover:hover) and (pointer:fine)`, and let the verified
   seal keep `spring.bouncy` (already reserved for exactly this). No slab
   colour psychology: colour must never imply a recommendation.
8. **Chart arrival.** `ChartCard` bars already scaleY with
   `spring.gentle` and `index * 0.03` capped at 0.5s, close to Squint's
   deal stagger. Borrow the counter roll for first/last value labels
   instead of static text, and skip Squint's blur (blur on data reads as
   decoration; our figures must stay crisp).
9. **Nav-swap choreography for sheets.** Squint swaps nav layers in pure
   CSS (64px travel, 30ms child stagger, `.42s`). Our `Sheet`
   (`src/components/ui/Sheet.tsx`) already beats this on physics (velocity
   handoff, momentum projection). Borrow only the stagger: header actions
   in `OfferDetailSheet` fade in 30ms apart after the panel settles.

### Phase 3 candidate (needs a freeze decision, not now)

10. **A shortlist duel for saved quotes.** Duet's keep/pass board, applied
    only to already-verified saved quotes, ending in a verdict card (kept
    option, its catch, its annual cost, basis line). This is the one
    genuinely new experience Squint suggests. It cuts both ways: drag
    sorting can rush a financial decision, and it must never imply the app
    picked a winner. If comprehension testing ever supports it, it needs a
    decision-log entry and a frozen-surface edit in the same change, plus
    the existing drag physics. Do not build it under the current freeze.

### Do not copy

- **Black gallery aesthetic and glass blur.** `blur(50px)` surfaces are
  heavy on low-end Android and pointless behind figures. Our solid pill
  header (`DeskHeader`) and solid sheets are the correct local answer;
  reduced-transparency handling already exists in `globals.css`.
- **Masonry image-first cards.** Squint cards lead with imagery because the
  image is the content. Ours lead with the catch and the figure
  (`ProductComparisonCard` header, catch, then `MoneyPair`). Aspect-ratio
  masonry would bury structured costs and break the phone swipe deck height
  rules in `globals.css`.
- **Hover-only save.** Squint hides Save until hover/focus on cards. On
  touch there is no hover, and our rule forbids hover-only affordances.
  View details stays always visible.
- **12px base type and taste-based ranking.** Squint body is 12px; our floor
  is 16px for reading copy. Squint ranks by taste ("most saved", Duet
  leaning); we rank by the user's stated criteria over dated rate tables.
  No taste inference may touch ordering, ever.
- **Dead affordances.** The disabled "Marketplace Soon" nav item and the
  404 hero ("This page isn't here" with a collage preview) are charming
  there and wrong here: no dead ends without a next step is our rule.

## 6. Risks and blockers

- Freeze: items 1 to 6 and 7 to 9 touch existing components only. Item 10
  needs the `docs/PRODUCT_GOAL.md` frozen-surface edit plus decision log,
  and user comprehension evidence first.
- Verification strings: nothing here may add a figure, provider or claim.
  The save toast and duel verdict must reuse engine output verbatim
  (`formatZar`, turn summary), never restate a number in new words.
- Performance: all phase 1 items are transform/opacity/blur-once. Blur is
  the one expensive property; keep it to first paint on the empty state and
  off under reduced motion and coarse pointers where sensible.
- Contrast: Squint's muted-on-black ramp does not transfer. Any new muted
  text must pass `pnpm check:contrast` against our tokens.

## 7. Sources

- https://squint.to/ (HTML head, stylesheet, rendered gallery snapshot)
- https://squint.to/sitemap.xml (869 URLs, 861 designs, counted in browser)
- https://squint.to/about , /help , /mcp , /privacy , /terms , /contact
- https://squint.to/duet (rendered picker and Motion board, screenshots)
- https://squint.to/image/d_bx9dec18ozk8 , /image/d_bx9dec17srk7 ,
  /image/d_oo5re0ffgrpz (detail pages and meta)
- https://squint.to/?category=motion (rendered Motion results)
- https://squint.to/_next/static/chunks/0a33oah9j4_qs.css (all tokens and
  keyframes quoted above)
