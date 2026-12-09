# Squint (squint.to) — primary-source research & analysis

Researched 2026-12-09 against the live site. Scope: product, IA, copy, typography, colour,
layout, imagery, motion/animation, interaction, and technical fingerprints — taken from the
site's own HTML/CSS/JS, headers, `robots.txt`/`sitemap.xml`, `/manifest.webmanifest`, and
server-rendered subpages. No secondary write-ups were used.

Where this file lives and why: this repo already keeps site research in `docs/research/`
(e.g. `docs/research/link-by-stripe/`). Per the task brief ("a single Markdown file"), this
analysis is one file at `docs/research/squint-to-analysis.md` (not a per-site folder).

## Evidence classes

| Class              | What                                                                                                                                                                                                                                         | Trust                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **SOURCE-CSS**     | The one shipped stylesheet, quoted verbatim: `https://squint.to/_next/static/chunks/0a33oah9j4_qs.css` (127,681 bytes, single chunk for every route fetched). Token values, keyframes, media queries below are from this file unless stated. | Highest — shipped design system                                                                                                |
| **SOURCE-JS**      | Shipped JS chunks under `/_next/static/chunks/` (Turbopack bundles, minified). Constants quoted from bundle text (Mascot engine, Duet drag, MCP intervals, video `IntersectionObserver`s, PostHog init).                                     | Highest for behaviour parameters; class/component names survive minification, local variable names do not — inferences flagged |
| **SSR-HTML**       | Server-rendered HTML from `webfetch` (format `html`/`markdown`) — `https://squint.to/`, `/about`, `/mcp`, `/duet`, `/help`, `/contact`, `/privacy`, `/terms`, `/image/<id>`.                                                                 | High for copy/IA; homepage body is mostly a loading skeleton (see §1)                                                          |
| **HEADERS**        | Response headers via direct fetch (`Server`, `x-powered-by`, cache, preload `Link`, CSP…).                                                                                                                                                   | High                                                                                                                           |
| **INFERRED**       | Rendered-behaviour reading of CSS/JS (e.g. what `.nav-swap` is _for_). Always labelled.                                                                                                                                                      | Medium                                                                                                                         |
| **NOT VERIFIABLE** | JS-only/runtime states not exercised (logged-in flows, actual pixel rendering, video content, frame timing). Listed in §10.                                                                                                                  | —                                                                                                                              |

Citations are inline as `(source: …)` per claim or per section.

---

## 1. Fetch log — what was retrieved, what blocked

| URL                                      | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `https://squint.to/` (markdown)          | Almost empty body: nav only (`Explore`, `MCP`, `Marketplace Soon`, `Duet`). JS-rendered gallery.                                                                                                                                                                                                                                                                                                                                                                      |
| `https://squint.to/` (html)              | 151,418 bytes SSR shell: `<title>`, meta/OG, full `<header class="nav">`, and `<main aria-busy="true">` containing only a **skeleton masonry grid** (4 `grid-col`s, 16 `sk sk-card` placeholders with `--i:0..15` and varied aspect-ratios). No design cards, no hero copy in SSR HTML. Data streams in via RSC flight payload (`self.__next_f`) + client fetch (`/api/designs` in JS). Four card posters are `<link rel="preload" as="image" fetchPriority="high">`. |
| `https://squint.to/about`                | Full SSR text (49,010 bytes HTML; `x-nextjs-prerender: 1`).                                                                                                                                                                                                                                                                                                                                                                                                           |
| `https://squint.to/mcp`                  | Full SSR text + separate JS chunk (`18bn8-8thizhi.js`) carrying all `mcpl-*` landing animation logic.                                                                                                                                                                                                                                                                                                                                                                 |
| `https://squint.to/duet`                 | SSR intent-picker: 7 category cards (`Web`, `Mobile`, `Branding`, `Motion`, `Illustration`, `Posters`, `Print`) with `media.jpg/webp?size=card` imagery. Play state is JS-only.                                                                                                                                                                                                                                                                                       |
| `https://squint.to/help`, `/contact`     | Full SSR text. Contact form fields are SSR; submit/Turnstile behaviour is JS.                                                                                                                                                                                                                                                                                                                                                                                         |
| `https://squint.to/privacy`, `/terms`    | Full SSR legal text (last updated 2026-12-02 / 2026-11-30). Primary source for infra/analytics/auth facts.                                                                                                                                                                                                                                                                                                                                                            |
| `https://squint.to/image/d_bx9dec18ozk8` | Title only in markdown ("Phone number input with flag · Squint"); HTML contains `image-frame`, `image-caption` (skeleton line SSR), `more-heading` "More like this". Detail data is JS/API-fed.                                                                                                                                                                                                                                                                       |
| `https://squint.to/robots.txt`           | `Allow: /`; `Disallow: /api/ /admin /settings /me /signin /mcp/authorize /mcp/connect`; `Sitemap: https://squint.to/sitemap.xml`.                                                                                                                                                                                                                                                                                                                                     |
| `https://squint.to/sitemap.xml`          | 3,479+ lines: 8 static routes (`/`, `/mcp`, `/duet`, `/help`, `/about`, `/contact`, `/privacy`, `/terms`) then hundreds of `/image/d_…` URLs with `<lastmod>` clustered by batch (`bx5dec…`, `bx6dec…`, `bx7dec…`, `bx8dec…`, `bx9dec…` = Dec 5–9 drops, 2026). Homepage `changefreq: daily`, rest `monthly`.                                                                                                                                                         |
| `https://squint.to/manifest.webmanifest` | PWA manifest (see §8).                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| CSS chunk `0a33oah9j4_qs.css`            | 127,681 bytes, fetched in full. All routes fetched reference this same stylesheet.                                                                                                                                                                                                                                                                                                                                                                                    |
| JS chunks                                | 14 chunks referenced by homepage HTML (sizes §8); extra per-route chunks: `18bn8-8thizhi.js` (MCP landing), `2d_kmoe20dcsx.js` + `314nua_hweieq.js` (Duet/taste), `07ldukwdyfslm.js` + `19ac3xv7ibt50.js` (image page).                                                                                                                                                                                                                                               |
| Media samples                            | `/media/designs/d_bx9dec18ozk8/poster.jpg?size=card` → `image/jpeg`, `Cache-Control: public, max-age=3600`. `/mcp/col-1.webp` → 7,826 B; `/mcp/duet-front.webp` → 15,256 B; `/og.jpg` → 91,579 B. Geist Sans woff2 → 69,488 B. All 200, no redirects observed on any fetch.                                                                                                                                                                                           |

**JS-rendered limits (explicit):** the Explore feed contents, search results/suggestions,
filter panel contents, profile menu, sign-in flow, collection/save/share states, Duet play
state, taste-card values, and image-detail data are client-fetched (`/api/designs`,
`/api/search`, `/api/me`, …). Their _markup/CSS/classes and logic_ are verified in SOURCE-JS/
SOURCE-CSS; their _rendered pixels and live timing_ were not browser-viewed for this report.

## 2. Product, positioning, audience

- **One-line position (title/meta, SOURCE-SSR):** "Squint · Design gallery your AI agent
  learns your taste from" — "Squint is a curated gallery of web, mobile, branding and motion
  design. Save what you love, and your AI agent learns your taste through MCP."
- **About page thesis (`/about`):** "A design gallery your AI agent can learn your taste
  from. Find what you like, keep it, and let your agent build with it." Six capabilities:
  Explore (hand-picked gallery: web, mobile, branding, motion, illustration, posters,
  print), Collections (private by default, optionally public/shareable), Duets (keep/pass
  game → taste card), Your own designs (upload or paste link; auto-filled title/maker/
  category; suggest for Explore), Your agent (MCP), Credit to makers.
- **Free/private framing (`/about`, `/privacy`):** "Squint and its MCP are free. Looking
  around needs no account… new collections start private." No ads, no data sale (Privacy).
  Run by Shaigexp LLC, Albuquerque NM (`/privacy`, `/terms`).
- **Audience (INFERRED from copy + IA):** designers/developers who build with MCP agents
  (Claude Code, Cursor, Codex named on `/mcp`, `/help`). The gallery _is_ the onboarding —
  no marketing hero on `/`; the product surface opens immediately.
- **Copy voice:** plain, short, sentence-case, second-person, contractions, no buzzwords.
  Examples: `"Keep what you love."` (Duet play head, SOURCE-JS), `"It looks. You decide."`
  (`/mcp` h2), `"The fine print is…"`. Legal pages styled the same way ("in plain words",
  "The short version"). Emoji: none observed in any SSR copy. Spelling is US/neutral
  ("color" in taste-card facts labels `COLOUR` — actually SOURCE-JS taste builder uses
  `COLOUR` as a dt label; UI copy elsewhere uses "colors" on `/mcp`).

## 3. Information architecture

Routes (sitemap + footer + robots, SOURCE-SSR):

| Route                                               | Purpose                                                                             |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `/` (Explore)                                       | Masonry gallery feed. Query filters: `/?category=branding                           | web | mobile | motion | illustration | posters`(footer links). Default sort`new` (SOURCE-JS filter state) |
| `/mcp`                                              | MCP landing + agent connect (`/mcp/connect`, `/mcp/authorize` disallowed in robots) |
| `/duet`                                             | Taste-finding game (intent picker → keep/pass → name → taste card)                  |
| `/image/<d_id>`                                     | Design detail + "More like this"                                                    |
| `/me`                                               | Collections (robots-disallowed; footer "Collections → /me")                         |
| `/signin`                                           | Email-code sign-in (robots-disallowed)                                              |
| `/help`, `/about`, `/contact`, `/privacy`, `/terms` | Static info/legal                                                                   |
| `/settings`, `/admin`                               | Account/admin (robots-disallowed; classes `settings-*`, `admin-*` in CSS)           |

**Global nav (all pages, SOURCE-SSR HTML):** left = mascot logo (inline SVG, 24–26px) +
`Explore` / `MCP` / `Marketplace` (disabled, `aria-disabled`, with `Soon` chip). Centre =
search pill + filter icon-button. Right = `Duet` pill-button (ticket-like SVG icon),
grid-columns button (3–6), `+` add-images button, avatar, mobile menu button.
Active link gets `.is-active` + `aria-current="page"`.

**Footer (everywhere, SOURCE-JS text + SSR):** 3 columns — Product (Gallery, Collections,
Duets, MCP `NEW` chip, Taste packs `SOON` chip, non-link), Explore (category links),
Company (About, Contact, Privacy, Terms) — then footer bar: white squircle logo with two
eye-dots, "Squint © 2026", X link (`https://x.com/trysquint`, `@trysquint` in Twitter meta).

## 4. Homepage (`/`) anatomy, in order

There is **no hero section**. First screen = app chrome + gallery (SOURCE-SSR + SOURCE-CSS):

1. Sticky nav (80px, see §7).
2. `<main>` gallery: `.grid` flex row of `.grid-col` masonry columns (default 4; user-settable
   3–6, persisted in browser storage per `/privacy`). Cards are balanced across columns by
   cumulative `height/width` ratio in SOURCE-JS ("shortest column next" packing), not CSS
   columns. A lead `.grid-lead` tile (340/470 ≈ taste-card ratio) can head column 1.
3. Each `.card` (radius 24, `outline: 1px solid #ffffff1a`, `overflow:hidden`,
   `content-visibility:auto`, absolute `.card-link` inset-0): cover image/video; hover/
   focus overlay (top gradient `#000c→transparent`, 140px) revealing two glass pills —
   maker chip (avatar/initals + name, external source link, `rel="noopener noreferrer nofollow"`)
   and white `Save`/`Saved` bookmark button (34px). Below-fold skeleton cards while paging.
4. `.feed-end` (1px sentinel for infinite scroll — INFERRED from class + `ScrollMemory`).
5. Toast (save feedback, §6.3), picker popover, modals, cookie notice, custom scrollbar (§6).

Search states (SOURCE-CSS classes): `.results-head` ("Results for …" 22px, term in white,
muted prefix in `--glass-text-4`), `.search-panel` (420px glass popover, browse view with
recent searches/makers/tags + suggestions listbox, combobox ARIA in SSR HTML).

Columns control (SOURCE-SSR inline styles are unusually revealing): the grid-menu popover
ships a live 4-column preview stage — 30 `.gtile` spans with inline `width/height/transform`
and staggered `--d:0ms…135ms`, greys `#2a2a2a/#333333/#383838/#3d3d3d/#2f2f2f`, radius
`3.885px`, plus a slider track (3–6, `role=slider`, odometer number in knob and tip).

## 5. Subpage anatomy (section order)

### 5.1 `/mcp` — the only true marketing landing (SOURCE-SSR markdown + SOURCE-JS `McpLanding`)

1. Hero: row of agent logo chips (`.mcpl-logos`, 24px `/mcp/<agent>.webp`), h1
   "Give your agent taste", sub "Connect Squint to Claude Code, Cursor or Codex. It checks
   every build against the designs you saved."
2. Action row: mono copy-pill `https://squint.to/api/mcp` (click-to-copy, swaps to check
   1.5s) + white pill `Connect your agent` → `/signin?next=%2Fmcp%2Fconnect`.
3. 3D taste-card stage (`.mcpl-stage`, 320px card, dark variant `#26272b`): the same
   tilting/flipping taste card as Duet (§6.6), front = socket graphic + `SQUINT · MCP`,
   back = "WHAT YOUR AGENT READS" facts (Duets/Collections/Taste packs/Explore).
4. "Everything it reads, you picked" — 3-up box (`.mcpl-reads-box`, 1px `#1f1f1f` dividers):
   Collections mini-board (rotating), Duets pair (rotating), Taste-pack spec card
   (rotating v3–v6). Caption = bold lead-in + one sentence each.
5. "Ask it like you'd ask a designer" — left gradient panel (violet `#f6f0ff→#050505`
   oklab gradient, 400×416) "Just ask your agent" + connect CTA; right prompt list
   ("Try it"): 4 copyable prompt rows, each prompt text + mono tool name
   (`get_taste_pack`, `find_similar`, `search_explore`, `create_collection`).
6. "It looks. You decide." — trust row: mascot-face tile (272×240 white, 112px black
   circle head with two white eye bars) + 3 dark cards (Only on your word / Private stays
   private / Unplug anytime) each with a 24px line SVG (eye, lock, plug).
7. FAQ accordion ("Good to know.", 6 questions, `grid-template-rows` expand, §6.5).
8. Footer (shared).

### 5.2 `/about` (SSR)

H1 + standfirst + 2 CTAs (`Start exploring` → `/`, `Connect your agent` → `/mcp`) →
"What you can do here." 3-col card grid (`.about-grid`, `min(960px,100%)`) ×6 →
"Free, and private by default." + Help/Contact links → footer.

### 5.3 `/duet` (SSR intent + SOURCE-JS play)

Intent screen: mono eyebrow `DUET`, h-copy "What are you making?" / "Pick one to start.",
7 category cards dealt in. Play screen: head "Keep what you love." (SOURCE-JS), 3-slot
grid between `KEEP`/`PASS` mono side labels with counters, `Finish` pill. Then naming
screen (auto-growing name field) and taste-card reveal/share (§6.6).

### 5.4 `/image/<id>` (SOURCE-CSS/JS)

Alt nav (`.image-nav`: left back/more, centre tag chips 32px, right share/save/more) →
centred figure (`.image-frame` ≤740px tall, radius 24, `object-fit:contain`, underlay
image) → caption (16/30, centred, balance wrap; credit line muted with underlined maker
link) → "More like this" `.more-heading` (24/500) + gallery grid.

### 5.5 `/help`, `/contact`, `/privacy`, `/terms` (SSR)

Help: h1 + search box + anchor chips (Getting started / Duets and taste packs / Connect
your agent / Account and privacy / Credit to makers) + long Q&A sections. Contact: h1 →
form (Name/Email/Message, `Send message`) → "Looking for a quick answer?" help card.
Legal: h1 + date + sticky anchor chip nav + short-version lede + numbered sections,
688px measure (`.legal-doc`).

## 6. Motion & animation — the core of this report

**Library verdict (SOURCE-JS, all fetched bundles searched):** no GSAP, no Framer Motion/
Motion, no Lenis, no Three.js/WebGL (the single `three` hit is the word "three" in MCP
landing copy; `framer` hits are `requestAnimationFrame` substrings). Motion = hand-written
CSS transitions/keyframes + a small amount of custom rAF/WAAPI JS. No `<canvas>` marketing
hero; canvas appears only for (a) mascot grain texture generation, (b) video-poster capture
on import, (c) Duet fly-to-pile FX layers.

### 6.1 Global motion tokens (SOURCE-CSS `:root`, verbatim)

- `--ease-out: cubic-bezier(.2, .7, .2, 1)` — the house ease (comments-free, one token).
- Nav-swap ease (local): `cubic-bezier(.22, 1, .36, 1)`.
- Dominant micro-durations: `background-color .14s/.16s` (×20 rules), `opacity .16s/.2s`,
  `transform .16s–.26s var(--ease-out)`, popovers `.22s in / .26s out`, modals `.32s`,
  toasts `.28s/.32s`. Only 2 `cubic-bezier()` literals exist in the whole stylesheet;
  everything else rides `var(--ease-out)` or keyword easings.

### 6.2 All 33 keyframes (SOURCE-CSS, decoded verbatim)

`card-in` (opacity0+translateY12→none) · `sk-shimmer` (translateX −100%→100%) ·
`duet-fade/-rise/-unblur/-num-in/-num-down/-finish-in/-deal/-return/-away/-draw/-nudge/-blink` ·
`taste-in` · `auth-blink` · `gtile-in` · `imodal-in/-fade/-pop/-menu-in`, `idot-in`,
`itile-load` · `mcpl-tile/-pic-out/-pic-in/-swap-in/-duet-back-in/-duet-front-in/-duet-out/-kept-in` ·
`cookie-in`. Bodies (from-states): deal = `opacity0, blur(6px), translateY18px, scale.94`;
unblur = `opacity0, blur(12px)`; away = `opacity0, blur(8px), translateY-10px`;
pic-in = `opacity0, scale1.22`; pic-out = `scale.84`; gtile-in = `scale.86`;
taste-in = `opacity0, scale.96`; cookie-in = `translateY16px`.

### 6.3 Gallery & chrome micro-motion

- **Card entrance:** `card-in .7s var(--ease-out) both`, delay `calc(var(--i,0)*60ms)` with
  `--i = min(index % 30, 12)` (SOURCE-JS) — stagger caps at 12 steps / 720ms, then wraps.
  Same recipe on collection cards, wall cards. If reduced-motion store flag is on, JS sets
  inline `animation:"none"` on the card.
- **Card hover (and `:has(:focus-visible)` — keyboard parity, not hover-only):** overlay
  gradient `opacity .22s`; pills `opacity .22s + translateY(-4px→0) .26s var(--ease-out)`;
  pill press `scale(.92)`; save-pill hover `#e8e8e8`. Unloaded images sit on `--surface`
  with a 1.6s `ease-in-out infinite sk-shimmer` sweep (`linear-gradient(100deg, transparent
  30%, #ffffff0a 50%, transparent 70%)`, `translate(-100%)`); skeletons `.sk` same shimmer.
- **Buttons:** `.icon-btn/.duet-btn/.avatar` press `scale(.95)` `.16s var(--ease-out)`;
  `.pill-btn:active scale(.96)`; `.save-btn:active scale(.95)`; `.modal-create:active
  scale(.98)`; `.share-copy:active scale(.95)`; nav-link colour-only `.16s`.
- **Nav-swap (image↔gallery nav crossfade, SOURCE-CSS `.nav-swap`):** two nav layers
  stacked in one sticky grid cell; `--swap-shift:64px; --swap-time:.42s;
  --swap-ease:cubic-bezier(.22,1,.36,1)`; children stagger via `transition-delay: 30ms`
  steps (nth-child 2/3); inactive layer `opacity0 + visibility:hidden (delayed .42s) +
  translateY(∓64px)`, `.is-browsing` flips which layer is on top; `.is-moving{overflow:clip}`.
  Reduced motion: `--swap-time:0s`. (Trigger is route/view state — INFERRED pairing with
  gallery↔image navigation.)
- **Popover family (search, grid menu, profile, share, menus):** enter `opacity .18s +
  transform .26s var(--ease-out)` from `translateY(-6px) scale(.98)` (top-origin) or
  `translate(-50%,8px) scale(.97)` (toast picker, bottom-origin); exit `.22s` with
  `visibility 0s linear .22s` delay. Search panel additionally animates `height .28s`
  (browse↔suggestions morph) and inner views crossfade `.2s 80ms`.
- **Toast (save feedback):** fixed bottom-centre, `translate(-50%,16px)+hidden` →
  `translate(-50%)` `.32s var(--ease-out)`; inner opacity `.2s`; chevron rotates 180°
  `.22s` when picker opens upward from toast; contains 44px thumb, label, collection pill,
  divider, `Undo`.
- **Modal (new collection):** overlay `#0000004d` fade `.2s`; card `translateY(12px)
  scale(.97)+opacity0` → none `.32s var(--ease-out)` / opacity `.2s`; close `scale(.92)`;
  switch knob `translate(20px)` `.24s var(--ease-out)` (knob inverts black-on-white when on).
- **Grid-menu odometer:** `.roll-strip{transform:translateY(calc(var(--v)*-20px));
  transition:transform .46s var(--ease-out)}` (digits 3-4-5-6 strip), knob tip
  `scale(.8) translateY(6px)` → in `.22s`, knob face `scale(1.08)` while dragging,
  reset-icon `rotate: calc(var(--spins)*-360deg)` `.62s var(--ease-out)` (spin-count token),
  tiles `gtile-in .52s calc(var(--d)+40ms) backwards`.
- **Mobile menu:** right sheet `translateX(100%)→0` `.3s var(--ease-out)`, scrim fade `.22s`,
  radius `24px 0 0 24px`, safe-area padding.
- **FAQ (MCP):** `grid-template-rows 0fr→1fr` `.28s var(--ease-out)`; plus/minus SVG swap.
- **Import modal:** `imodal-in .36s` (translateY6), menu-in `.24s` (scale.98), pop `.3s`
  (scale.97+translateY8), dot-in `scale.6 .3s`, tile-load shimmer `1.4s infinite`
  (background-position 120%→−120%).

### 6.4 Scroll behaviour

- No `scroll-behavior:smooth` anywhere (the only hits are `overscroll-behavior:contain`
  on search/filter/mobile-menu scroll areas). Native scroll, no Lenis/virtual scroll.
- **Custom PageScrollbar (SOURCE-JS `PageScrollbar` + SOURCE-CSS `.sbar`):** native bars
  hidden (`html/body::-webkit-scrollbar{display:none}`, thin 6px `#fff3` elsewhere); a fixed
  12px right rail with 6px thumb (`#ffffff40`, radius 3px) is JS-dragged (`pointer capture`),
  thumb `min-height 36px`, `translateY(4 + progress*room)` rAF-throttled; fades in on scroll
  (`is-awake`, 900ms idle timeout, sticky on `:hover`), widens 6→8px on hover/drag
  (`#ffffff73`, dragging `#ffffffa6`); `pointer-events:none` under `(hover:none)`; hidden
  when content ≤ viewport (`max<2 → .is-off`).
- **ScrollMemory (SOURCE-JS):** saves `scrollY` per `pathname+query`; on return, rAF restore
  loop retries until position stable within 2px for 12 frames or 4s elapse, cancellable by
  wheel/touch/keydown/mousedown (capture, passive).
- Video cards: two `IntersectionObserver`s (SOURCE-JS) — `near` (rootMargin `600px 0px`)
  lazily sets `src`/`poster`, `seen` (threshold `.2`) plays/pauses. Images: `loading=lazy`
  except first 4 (index<4 when not paging) `eager` + `fetchPriority=high` + head preloads;
  aspect-ratio corrected from natural size on load.
- No parallax, no scroll-driven animations (`animation-timeline` absent), no marquees
  found in CSS/JS searched.

### 6.5 Duet motion system (SOURCE-CSS + SOURCE-JS `squint_duet.js` chunk)

- **Intent deal:** cards `duet-deal .62s var(--ease-out) calc(.22s + var(--k)*45ms) backwards`
  (blur6/translate18/scale.94 → settled); head line1 `duet-rise .56s`, line2 (grey
  `#5c5c5c`) `duet-unblur .9s … .14s` (blur12→0), hint `.56s … .32s`; mono `DUET` mark fade
  `.4s`. On pick: unpicked cards `opacity0 + blur(8px)` `.32s`, head `duet-away .42s`
  (blur8, −10px) via `[data-going]`.
- **Category-card hover tilt (SOURCE-JS):** rAF lerp toward pointer targets —
  `translate3d + perspective(800px) rotateX/rotateY + scale`, writing `--glow/--gx/--gy`
  (radial sheen position, `.duet-cat-sheen` radial at gx/gy + bottom scrim) and
  `zIndex = round(10*glow)`; loop idles when settled (Δ<.002). Convergence factor
  minified as `u` (value not recovered — NOT VERIFIABLE precisely).
- **Play drag (SOURCE-JS):** pointer drag threshold 5px → `data-lifted` (`scale:1.0968`,
  shadow `0 30px 60px #0009`, `cursor:grabbing`, `.2s var(--ease-out)`); velocity smoothed
  `vx = .7*inst + .3*vx`; card follows with `rotate = f(dx)`, positive-drag `blur ≤6px` +
  `opacity ≥.7`; side labels react: `[data-lean=keep|pass]` dims opposite label/count to
  `#3a3a3a`, `[data-armed]` shifts label `translate ±8px` `.32s`; counters roll
  (`duet-num-in/down .32s`, translateY8, tabular nums, mono). Hold (380ms timer in JS) or
  hold-Space → zoom veil: `backdrop-blur(24px)` + `#0009`, frame scales from card rect
  (origin 0 0), hi-res img crossfades `.2s` when ready. Keyboard: ← keep, → pass,
  Backspace undo (per `/help`).
- **Release flight (WAAPI, SOURCE-JS):** `element.animate` 560ms `cubic-bezier(.55,0,.2,1)`,
  `fill:forwards`. Keep: hold to offset .72, end at side-pile centre `rotate(-14deg)
  scale(.16) opacity0`. Pass: offset .55 midway (`translate −150px, rotate 6deg, blur(16px),
  opacity .4`) … (tail truncated in bundle extract). A canvas fly-layer (`duet-fx is-back/
  is-front`, two full-bleed canvases) carries cloned images to the piles (`send/move` API in
  JS); exact particle rendering not decoded (INFERRED: image-clone flight, not particles).
  New top card enters `duet-deal .62s … .18s`; undo returns with `duet-return .46s`
  (blur8/scale.86). Keep/pass also cues the mascot (§6.7): keep → `happy, 900ms, look[-.9,.15]`;
  pass → `squint, 700ms, look[.9,.15]`; Finish → `think, 1600ms` then naming screen.
- **Naming:** `duet-rise .56s (.16s save btn)`, underline `duet-draw .7s … .18s` (scaleX 0→1),
  invalid nudge `duet-nudge .38s` (translateX −5px at 40%), auto-grow field via hidden
  measure twin + `font-size .18s` transition, blinking caret bar 1.1s `step-end`.
- **Exit:** `[data-out]` whole board `duet-away .42s forwards` (blur8/−10px/fade).

### 6.6 Taste card (shared Duet reveal + MCP hero, SOURCE-CSS `.taste*` + SOURCE-JS)

Physical slab: 340×470 stage (scaled `--fit`), `perspective:1200px`, `.taste-tilt`
(`preserve-3d`, grab, `will-change:transform`), 14 `.taste-slice` layers at
`translateZ(-6.5px…6.5px)` giving real edge thickness, faces at `translateZ(±7px)`,
back `rotateY(180deg)`. Face = oklab-mix gradient from `--slab` (default `#dddbd6`) with
inset highlights/shadows; `S` mark 430px/700 bleeding off bottom-right (`-132px/-48px`)
with layered text-shadow; SVG-feTurbulence grain (`mix-blend:overlay`, opacity
`calc(var(--grain)*.9)`, default grain .5, tile 180px); sheen = radial+linear gradients,
`soft-light`, driven by `--sx/--sy/--sa` CSS vars. Colour re-skin transitions the registered
`@property --slab` colour `.52s var(--ease-out)`; swatch slider reveals via
`clip-path:inset(…)` `.42s`, hue thumb `scale(1.12)` dragging, picks `scale(1.08)` hover /
`.94` active with ring `inset:-4px`.
Tilt/flip JS (SOURCE-JS, exact): rAF loop, dt-normalised lerp `1−pow(.91, dt/16.67)` toward
pointer target, momentum decay `pow(.92, …)` when free; flip animates 760ms with
`1−(1−t)^5` (quint-out) and `translateZ(40·sin(flip/180·π))`; sheen vars computed from
rotation (`--sx = 50−2.4·o`, `--sy = 50+3·rx`, `--sa = clamp(.35+|o|/30+|rx|/25)`);
transform string `translateZ() rotateX() rotateY()`. Entry `taste-in .6s … 40ms` (scale.96).
Share overlay (`.tshare`): backdrop fade `.42s`, flyer images `will-change:transform,opacity`
fixed-position, stage `@property --ar/--share-cw` size morph `.42s`, side tool pills expand
via `clip-path` circle→rect `.24s/.3s` with items staggered `60ms + i*30ms` (scale.8→1),
closing state shortens to `.16s/.2s`.

### 6.7 Mascot engine (SOURCE-JS module 17527/69043 — the site's signature motion)

A squircle "eye-creature" (white blob path, two black stroke "eyes" `#0b0b0b`, viewBox
100×100). One shared rAF loop for all instances (Set registry), paused when
`document.hidden`; dt clamped `.05s`; pointer velocity EMA (`.5` blend), decayed
`exp(−12·dt)` after 60ms still. Per-instance state machine — modes:
`idle · bored (>3.2s still) · yawn (last 1.8s before sleep) · sleep (16s still, E=16000) ·
squint (pointer over .card/.duet-card via pointerover/focusin) · happy (toast fired, 1700ms) ·
think/cues (external mood API, default 900ms) · startle (pointer speed >2600px/s within
1.8× size, 420ms, 2s cooldown; also <550ms after wake)`.
Details: gaze = `tanh(dx/1.6a)` toward pointer, bored saccades every 600+1700·r ms, idle
glances (6%·dt chance, 550ms), think = orbiting gaze `sin(t·1.1+phase)`; blink triangle
wave 160ms every 2000+4200·r ms, 18% double-blink (second at 1.4–2.4×); wink 750ms on
`pointerdown` (poke) and global cue API; body squash via per-mode scale targets lerped at
rate 6 (16 startle, 22 eyes startle/12 normal), breathing `scale 1±.006–.014 sin`;
rotation `rotate(.05·gx·57.3°)`. Gradients/shading/grain pattern only render ≥48px
(`b=12800/r` pattern tile); grain is a 256×256 canvas, seeded PRNG (seed 505), black/white
alpha noise → PNG dataURL pattern at `fillOpacity .5`. Reduced motion: `matchMedia` listener
calls `rest()` on every mascot (resets transform/eyes/gradient to static) and stops the loop.

### 6.8 MCP landing loops (SOURCE-JS `McpLanding` + SOURCE-CSS `mcpl-*` keyframes)

One guard hook for all loops: `if matchMedia('(prefers-reduced-motion: reduce)') return`
(no interval at all). Intervals: collections mini-board **3000ms** (old pics
`mcpl-pic-out .56s ease-in` scale→.84; new `mcpl-pic-in .9s` delay `calc(90ms·e + .14s)`
scale1.22→1; title/count `mcpl-swap-in .5s` translateY4; next-set preloaded via `new Image()`),
Duets pair **3200ms** (back-in/front-in `.8s` from translate(∓24–28px,10–14) scale.94 —
front delayed .12s; out `.48s ease-in` scale.96; `✓ Kept` badge `mcpl-kept-in .42s … .62s`
scale.9), taste-pack specs **3000ms** (v3 Geist-tight/24px/8-grid/"Soft, no bounce" →
v4 Inter-wide/#2f5bff/blue → v5 Serif-airy/#d9653b → v6 Mono-tight/#1f8a6a; swatch spans
`transition-delay:70ms·i` inline; spec values swap-in staggered 70ms). Hero taste card
`mcpl-tile .9s` (scale dip .94 at 40%). Copy feedback: check icon for 1500ms timeout.

### 6.9 Reduced motion handling (SOURCE-CSS: 11 `@media (prefers-reduced-motion:reduce)` blocks)

- Global kill in main bundle: `*{transition:none!important;animation:none!important}` —
  safe here because entrances are `backwards/both` from-states, so removing animation
  reveals the natural end state.
- Scoped exceptions: Duet caret blink kept (`1.1s step-end infinite !important`, only when
  focused); taste slider keeps `opacity .16s`; taste-tilt entrance `animation:none`;
  nav-swap `--swap-time:0s`; shimmer loops off; wall-pic transform off; gmenu tiles/knob off;
  imodal/auth caret off.
- JS: mascot `rest()`+loop stop; MCP intervals never start; taste tilt flip uses 0-duration
  path (`b` reduced flag in SOURCE-JS: rotation targets 0, flip progress forced end);
  card inline `animation:none` via store. **No reduced-motion handling was found for:**
  Duet drag flights (WAAPI durations are JS constants), PageScrollbar thumb, canvas FX —
  those radii rely on the global CSS kill for CSS-driven parts only. (INFERRED gap.)

### 6.10 Cursors, text, transitions summary

- Cursors: only `grab/grabbing` (Duet cards, taste tilt) and `pointer` on search/copy-pill.
  No custom/ trailing cursor. Focus ring global: `2px solid #fff, offset 2px`
  (`:focus-visible`); Duet/taste cards use double ring (`0 0 0 2px #000, 0 0 0 3.5px #fff`).
- Text animation: rise/unblur entrances (Duet), odometer rolls (grid knob, Duet counters,
  auth caret blink 1s step-end). No split-char/word stagger, no marquees, no shimmer-text
  found in shipped CSS/JS searched.
- Page transitions: Next.js client routing + `nav-swap` nav morph; Link prefetch on hover
  (`unstable_dynamicOnHover:!0` in SOURCE-JS); Duet board exit blur `.42s`.

## 7. Design tokens (SOURCE-CSS verbatim)

**Colour (`:root`):** `--bg:#000; --surface:#1b1b1b; --surface-hover:#262626; --text:#fff;
--text-muted:#7a7a7a; --text-placeholder:#9a9a9a; --card-outline:#ffffff1a; --avatar:#7faaab;`
Glass system: `--glass-bg:#1e1e1e99` (→ `lab(11.2636% 0 0/.6)` under `@supports color:lab`),
hover `#1e1e1ecc`, `--glass-blur:blur(50px)`, `--glass-fill:#ffffff14`, hover `#ffffff24`,
`--glass-line:#ffffff1f`, text tiers `#ffffffb3 / #fff9 / #ffffff80`. Panels `#1c1c1c`,
stage `#121212`, empty tiles `#1b1b1b/#161616/#121212`. Danger `#ff4132`. Duet badge (NEW):
text `#ffe08a` on `#3a3015`. Taste palette presets (JS): Off-white `#dddbd6`, Warm sand
`#c8b393`, Sage `#8e9d85`, Slate blue `#7890b4`, Clay `#b26a4f`, Ink navy `#232c45`,
Graphite `#3b3d42`. Essentially monochrome black/white/grey chrome; colour comes only from
the design images themselves (+ violet MCP gradient panel, §5.1).

**Typography:** Geist Sans + Geist Mono, variable `100–900`, `font-display:swap`, woff2,
preloaded via HTTP `Link` header + Next font preload. Fallback stack: GeistSans Fallback
(local Arial, `size-adjust:106.28%`, ascent/descent overrides) → system. Base body is
12px/16px in CSS but UI text is authored 13–16px (census: 14px×55, 15px×50, 16px×31 rules);
weights 500 dominant (×80), 400 (×11), 600 (×11). Display: MCP title/h2 40px/600,
tracking −.04/−.03em, line-height 64/44; page titles 32/500 −.03em; Duet head 44/500 −.04em
(32px mobile); auth title 26/500; modal name input 36/500 −.03em. Mono used for eyebrows/
counters/labels with `.08em` tracking (Duet `DUET`/`KEEP`/`PASS`), taste-card micro-labels
9px `.16em`. Tracking census: −.02em×7, −.01em×6, −.03em×5, .08em×4, −.04em×4.

**Layout/spacing:** page padding 24px (16px ≤520px). Nav 80px sticky. Grid gap 16px
(12px mobile). Legal measure 688px; MCP section 1200px, hero 640px; help/settings 680px.
Radii census: pill 999px×38, 24px cards×26, 16px×18, 20px×17, 12px×16, 22px×13, 28px×10,
18px×9. Targets: icon buttons 40px (20px icon + 10px padding), large 48px, pills 44px,
modal create 56px, save-btn 44px — most at/above 44px except 36px close/filter chips and
30px card glass buttons.

**Breakpoints (SOURCE-CSS census):** 520 (×6), 600 (×3), 640 (×5), 699, 760, 860, 899,
900, 1000, 1080, 1099, 519, 560 + `(hover:none)`×3 / `(hover:hover)`×1. Notable: nav wraps
≤860 (search full row), search 300→240px ≤1099, Duet board reflows ≤760, collections grid
4→3 (≤899) →2 (≤699) →1 (≤520).

**Imagery/icons:** design media served from same origin `/media/designs/<id>/poster.jpg|
media.jpg|media.webp?size=card`, avatars `/media/makers/<id>/avatar.jpg|webp|png?size=face`
(initials chip fallback). Videos: muted/loop/playsInline `<video preload="none">` with
poster swap (ext not verified in fetched strings). OG `1200×630` jpg. Icons: inline SVG
only, 20px box, white fills / `#9A9A9A` search glyph, duet ticket icon two-tone
(`#fff` + 40% overlap). Logo/mascot: white 100×100 squircle blob SVG path with two
`#0b0b0b` eye strokes (stroke-width ≈14.8 in logo instance) — same drawing as §6.7 engine.
No illustration system beyond this; `.badge.is-coat` uses inline SVG feTurbulence noise
as texture (data-URI, 120px tile, `mix-blend:overlay`).

## 8. Technical fingerprints

- **Stack:** Next.js (App Router/RSC flight `__next_f`, `x-powered-by: Next.js`,
  `x-nextjs-cache/prerender/stale-time` headers) built with **Turbopack**
  (`turbopack-2u1d16houkiyo.js` runtime, `globalThis.TURBOPACK` pushes). Served via
  **OpenNext on Cloudflare** (`x-opennext: 1`, `Server: cloudflare`, `Server-Timing:
  cfEdge/cfOrigin/cfWorker`, CF-RAY …-JNB). Matches `/privacy` ("Squint runs on Cloudflare…
  hosts the site and keeps our database and files, sends our emails, runs the bot check,
  and runs the AI models").
- **Headers (SOURCE-HEADERS):** HSTS `max-age=31536000`; CSP `frame-ancestors 'none';
  base-uri 'self'; object-src 'none'`; `X-Frame-Options: DENY`; `X-Content-Type-Options:
  nosniff`; `Referrer-Policy: strict-origin-when-cross-origin`; `Permissions-Policy:
  camera=(),microphone=(),geolocation=(),payment=()`; `COOP: same-origin-allow-popups`;
  `theme-color #000000`.
- **Caching:** `/` → `private, no-cache, no-store`; `/about` → `s-maxage=31536000` +
  prerender; static chunks/manifest/fonts → `public, max-age=0, must-revalidate`; card
  posters → `public, max-age=3600`.
- **PWA:** manifest `display:standalone`, bg/theme `#000000`, icons 192/512 + maskable 512;
  favicon 48 ico + png 192/512 + apple 180.
- **JS payload (homepage, as served uncompressed):** 14 chunks totalling ≈696KB —
  largest `2u-vcluo5a50p.js` 234,705B, `0-r8rzhrxgr0z.js` 164,089B, `0cz1d0mv5g_q7.js`
  112,541B (`noModule` fallback), then 41KB/38KB/32KB/30KB… + Turbopack runtime 9,974B.
  One CSS chunk (127,681B) serves all routes. (Gzip/brotli sizes not measured.)
- **Fonts loading:** both woff2 preload (`Link` header, `crossorigin`, `type=font/woff2`),
  `font-display:swap`, variable single files (Geist Sans 69,488B).
- **Analytics/bots:** PostHog init in JS — key `phc_xkNKcxPfnFDcH4QoMhXJCdExRvFHowDCbPJnVShzUPn4`,
  `api_host:"/e"` (same-origin proxy), `ui_host:"https://us.posthog.com"`,
  `defaults:"2026-08-30"`, `person_profiles:"identified_only"`, `capture_exceptions:true`,
  `capture_performance:{web_vitals:true}`, URL scrubbing in `before_send`. Consent-gated in
  EU/EEA/UK/CH per `/privacy`; cookie notice copy in JS. Cloudflare Turnstile on
  sign-in/contact forms (per `/privacy`; `turnstile` setup key in JS state).
- **API surface (SOURCE-JS strings):** `/api/me`, `/api/designs`, `/api/search`,
  `/api/me/searches`, `/api/region`, `/api/auth/sign-out`, `/api/import/{file,link,save,discard}`;
  public MCP endpoint `https://squint.to/api/mcp` (MCP landing copy-pill). Auth: email →
  6-digit code, 10-minute hashed expiry, 30-day sessions (`/privacy` + `/help`).
- **Performance techniques (verified):** skeleton SSR (no CLS from feed shell), first-4
  poster preloads + `fetchPriority=high`, lazy below-fold media, `content-visibility:auto`
  on cards, video near/seen IO gating (600px lookahead, .2 visibility play), image
  `decoding=async`, on-load aspect-ratio correction, hover prefetch of routes, single
  shared rAF loops (mascot, tilt) that idle-stop when settled/offscreen, `will-change`
  used sparingly (7 rules: tilt, knob, taste, share flyers).

## 9. Interaction design summary

- **Navigation:** persistent top nav (never a landing hero); search is the centrepiece
  (combobox + overlay panel with browse/suggest views + dedicated filter dialog with
  category/maker/tag panes, counts, reset/done). Grid-columns popover _previews_ the
  masonry reflow live before applying. Mobile: nav wraps, Duet becomes icon-only, grid
  button hidden ≤520px, full-height right menu sheet.
- **CTAs:** Duet pill (top-right, always), `Connect your agent` (white pill, MCP),
  copy-the-URL mono pill (MCP), `Start exploring`/`Back to Explore` (white pill on 404 empty
  state: "This page isn't here… Back to Explore", mascot 64px).
- **Forms:** sign-in = email → 6-digit code boxes (transparent-over-grid inputs,
  caret blink, Google button alongside — classes `auth-*`); contact = Name/Email/Message
  - Turnstile; import = drag-drop modal (2-up file tiles with × remove, title/maker/
    category auto-filled, "Suggest for Explore" switch, drop-confirm "Close without saving?
    … Keep going / Drop them"); limits 20 files, 10MB images / 20MB video (`/help`).
- **Save flow:** bookmark on card → toast "Saved to Unsorted" + collection picker
  (search field, rows with counts, "New collection" dashed-row creating private-first
  collection via modal with name input + private switch default on) + `Undo`. Pressing
  again removes. Keyboard/AT: `aria-pressed`, `aria-expanded/haspopup`, listbox/slider/
  dialog roles throughout SSR markup.
- **First-screen experience:** logged-out `/` = working gallery immediately (no wall, no
  hero, no cookie interstitial in SSR — cookie notice is a corner card, `cookie-in .32s`).
  Logged-out avatar renders empty grey circle; Duet intent works without account,
  saving a Duet/collection requires sign-in (`/help`).

## 10. What could not be verified

- Rendered pixels/timing (no browser was driven for this pass): exact hover feel, mascot
  frame behaviour in situ, Duet drag feel, taste-tilt response curves beyond JS constants.
- Logged-in surfaces (collections grid, settings, share popovers, admin) — classes/copy
  only, via CSS/JS/help text.
- Duet canvas FX inner rendering (fly-clone system identified; particle/trail internals
  in shared chunks not fully decoded) and category-card tilt lerp constant `u`.
- Video file formats/extensions and sizes inside `/media/designs/…` (element + poster
  `.jpg` verified; video src strings are template-built).
- Gzip/Brotli transfer sizes, LCP/CLS metrics, actual frame rates.
- Whether `.nav-swap` fires on route change vs hover-preview (CSS state names verified;
  trigger code is in the image-route chunk, not fully traced).
- Sign-in screen rendered layout (CSS classes + help/privacy copy only; `/signin` is
  robots-disallowed and was not fetched).

## 11. Raw transferable patterns (unsynthesised list)

1. One `cubic-bezier(.2,.7,.2,1)` token (`--ease-out`) drives nearly every transition; micro-interactions are `.14s/.16s`, popovers `.22s/.26s`, modals `.32s`, entrances `.5s–.7s`.
2. Card entrance: `card-in .7s` (opacity + translateY 12px) with delay `60ms × min(index % 30, 12)` — stagger capped and wrapped, not unbounded.
3. Hover-only card chrome is mirrored on `:has(:focus-visible)` in the same rules (gradient + pills + translateY −4px→0).
4. Masonry built in JS by cumulative aspect-ratio packing into the shortest column; re-layout on load from natural image size; user column count 3–6 default 4, persisted locally.
5. Skeleton feed is server-rendered with per-slot aspect-ratios and `--i` indexes before any data arrives; first 4 real posters are head-preloaded `fetchPriority=high`, rest lazy.
6. Video cards: `IntersectionObserver` near (600px margin) loads `src`/`poster`, seen (threshold .2) plays/pauses; `muted loop playsInline preload=none`.
7. Single shared rAF loop for all mascots: dt clamp 50ms, pointer velocity EMA, exponential decay after 60ms, loop stops when hidden/no instances.
8. Mascot mood stack with timed cues: idle/bored(3.2s)/yawn/sleep(16s), squint on card focus, happy 1700ms on toast, external cue API (mood + look vector + ms), startle on >2600px/s pointer speed, wink 750ms on pointerdown.
9. Blink model: 160ms triangle-wave eyelid, every 2000–4200ms, 18% double-blink; gaze via `tanh(dx/1.6a)`.
10. Grain texture generated once into a 256×256 canvas with seeded PRNG (seed 505), reused as SVG pattern fill — no image asset.
11. Taste card: 14 stacked slices `translateZ(−6.5…6.5px)` + faces at ±7px inside `perspective:1200px`; flip 760ms quint-out `1−(1−t)^5` with `translateZ(40·sin(flip/180°))`.
12. Tilt physics: frame-rate-independent lerp `1−0.91^(dt/16.67)`, momentum decay `0.92^(dt/16.67)`; sheen position/opacity derived from rotation angles via CSS vars.
13. Colour re-skin animates registered `@property --slab` (color syntax) over `.52s`; swatch slider reveal is a `clip-path inset` morph `.42s`.
14. Drag cards: 5px activation threshold, velocity smoothing `.7/.3`, rotation/blur/opacity tied to drag distance ratio, WAAPI release flight 560ms `cubic-bezier(.55,0,.2,1)` with `offset:.72` hold keyframe; new card deals in `blur(6px)+18px+scale(.94)` `.62s` staggered `45ms × index`.
15. Duets lean UI: armed side label translates 8px, opposite label dims, counters roll (translateY 8px `.32s`).
16. Hold-to-zoom uses a 380ms press timer (pointer or Space), backdrop `blur(24px)` veil, hi-res image crossfade `.2s` on ready.
17. Landing loops run on plain `setInterval` (3000/3200ms), preload next images with `new Image()`, and are never started when `prefers-reduced-motion` matches.
18. MCP demo cycles: picture swap scale-out `.56s ease-in` → scale-in from 1.22 `.9s` delayed `90ms × index + 140ms`; duet pair in from rotated offsets `.8s`; "Kept" badge pops at `.62s`.
19. Global reduced-motion kill (`* {transition:none!important; animation:none!important}`) is safe because entrances use `backwards/both` from-states; nav-swap instead zeroes its `--swap-time` token to `0s`.
20. Custom scrollbar replaces native (native hidden globally): JS-dragged thumb, min 36px, 900ms awake fade, widens 6→8px on hover/drag, matched rAF scroll handler.
21. Scroll restoration: per-route `scrollY` store; rAF retry until settled (±2px × 12 frames or 4s), cancelled by user input events.
22. Nav route morph: two stacked navs in one grid cell, inactive layer `translateY(∓64px)` + fade + delayed `visibility`, children staggered 30ms, `.42s cubic-bezier(.22,1,.36,1)`.
23. Grid-columns popover contains a scaled live masonry preview (inline `--d` stagger 0–135ms) plus an odometer digit strip (`translateY(calc(var(--v)*-20px))`, `.46s`) and a reset icon that rotates `−360° × spins` over `.62s`.
24. Glass system in two stops: hex alpha `#1e1e1e99` upgraded to `lab()` under `@supports`, `backdrop-filter:blur(50px)` shared token, fills at 8%/14% white.
25. Type is a single variable Geist Sans/Mono pair (100–900), `font-display:swap`, HTTP-preloaded woff2, Arial metric-matched fallback (`size-adjust:106.28%`).
26. No marketing hero on `/`: the gallery itself is the first screen; info pages (`/about`, `/mcp`) reuse the same nav/footer/glass tokens.
27. Save feedback is a bottom glass toast (thumb + label + collection pill + undo) opening upward into a scale/translate picker; collection creation defaults private via a switch that inverts knob colours.
28. Focus rings: global `2px #fff offset 2`; draggable cards use double ring `0 0 0 2px #000, 0 0 0 3.5px #fff`; press states are `scale(.92–.98)` on the `--ease-out` token.
29. `content-visibility:auto` on every card; unloaded media shows `--surface` + 1.6s shimmer sweep keyed off `:has(img:not([data-loaded]))`.
30. Analytics proxied same-origin (`api_host:"/e"`), EU-consent gated, URL scrubbed in `before_send`; bot protection (Turnstile) only on auth/contact forms.

## Sources index (primary only)

- Pages: `https://squint.to/`, `/about`, `/mcp`, `/duet`, `/help`, `/contact`, `/privacy`, `/terms`, `/image/d_bx9dec18ozk8`
- `https://squint.to/robots.txt`, `https://squint.to/sitemap.xml`, `https://squint.to/manifest.webmanifest`
- CSS: `https://squint.to/_next/static/chunks/0a33oah9j4_qs.css`
- JS: `https://squint.to/_next/static/chunks/*.js` (homepage set + `18bn8-8thizhi.js` MCP, `2d_kmoe20dcsx.js`/`314nua_hweieq.js` Duet/taste, `07ldukwdyfslk.js`/`19ac3xv7ibt50.js` image)
- Fonts: `/_next/static/media/Geist_Variable-s.p.43azbxi7zpibd.woff2`, `GeistMono_Variable.p.2vtemngyy8z-u.woff2`
- Media samples: `/og.jpg`, `/mcp/col-1.webp`, `/mcp/duet-front.webp`, `/media/designs/d_bx9dec18ozk8/poster.jpg?size=card`
