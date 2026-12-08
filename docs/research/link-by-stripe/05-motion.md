# 05 — Motion & animation (CSS/DOM tokens + frame-viewed sequences)

Engines: marketing = **Motion (motion.dev)** declarative sequences (no GSAP/Lottie/video anywhere) + CSS transitions; app = CSS keyframes on `linkUi` tokens. Stripe's stated principles (Villar, Checkout 2014; De Cock 2015): animation must carry context or it shouldn't exist; only `transform`+`opacity`, ~300ms, custom easings, animate elements independently, perceived speed > actual speed. The 2026 tokens below are that philosophy, quantified.

## 1. App motion tokens (verbatim, `linkUi`)

| Token                                                              | Value                                                                   |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `--linkUi-durationMicro / Quick / Fast / Medium / Slow / VerySlow` | `80ms / .15s / .25s / .35s / .4s / .5s`                                 |
| `--linkUi-durationStagger`                                         | `40ms`                                                                  |
| `--linkUi-easeBounce`                                              | `cubic-bezier(.34, 1.36, .64, 1)`                                       |
| `--linkUi-easeBounceStrong`                                        | `cubic-bezier(.34, 3.85, .64, 1)`                                       |
| `--linkUi-easeSmoothOut`                                           | `cubic-bezier(.22, 1, .36, 1)`                                          |
| `--linkUi-transitionCubicBezier`                                   | `cubic-bezier(.2, 1, .25, 1)`                                           |
| EnterScreen / ExitScreen / Move / Swap / Press / Hover             | `.5s / .3s / .5s / .7s` (all on transitionCubicBezier) / `.3s` / `.15s` |
| Distances Micro/Small/Base/Medium/Large                            | `4 / 6 / 8 / 12 / 30px`                                                 |
| Blurs Small/Medium/Large                                           | `2 / 3 / 8px`                                                           |
| Button press                                                       | `scale(.99)`; checkbox `transitionPress`                                |

The house curve is **fast-out, no overshoot** `(.2,1,.25,1)` for screens/moves; bounce curves are reserved for _value_ changes (digits, checkmarks) where the user's tap supplied momentum.

## 2. App keyframes, decoded

- **`AnimatedAmountValue-enter/leave`** (the amount roller): from `translate(±8px on dirX/dirY) + opacity 0 + blur(8px)` → `translate(0), opacity 1, blur 0`, `.15s` (durationQuick) `easeBounce`, **staggered 80ms per digit**; leaving digits reverse out the other side. Direction vars flip sign for increment vs decrement — a slot-machine odometer with blur masking the swap. Error: `amountShake` 60ms recover, swing 80ms, distance 6px/overshoot 4px.
- **`CodePuncherDigitEnter`** (OTP boxes): `translateY(8px) + blur(3px) + opacity 0` → settled. **`CodePuncherErrorShake`:** 0% `translate(0) scale(1)` → 20% `translate(+8px) scale(small)` → 45% `translate(−6px) scale(1)` → 70% `translate(+4px)` → 0. **`CodePuncherShimmer`:** `translateX(−100%→100%)` sweep for loading boxes.
- **`BubbleIn`** (success check): scale `1 → 1.2 (50%) → .9 (80%) → 1`, colour settles to brand400. **`checklistItemDraw`:** SVG `stroke-dashoffset` draw-on check (with Fill + Spin companions). **`emojiGrow`:** `scale(.75)+fade → 1`.
- **`AppLayoutLoaderLogoEnter`:** `opacity 0, scale(.9)` → 1; **`AppLayoutLoaderLogoShimmer`:** mask-position `140% → −140%` (36% hold) — light sweep across the logo while booting.
- **`BannerAnimation`:** `translateY(6px)+opacity 0` → settle (in-app banners). **`FadeOut`:** scale 1→1.2 while fading to brand400 (exit pop). `BankPicker-pulse/spin`, `BalanceLoadingScreen-*` (heading/button in-out + shimmer), `ConsentHeading-logoEnter/FadeIn`, `CombinedAgentWallet…Splash-checkIn` round out ~40 named keyframes.
- Marketing micro-transitions: colour/fill/opacity `.1s ease-in-out`; links `.15s linear`; nav buttons `.2s linear` (+radius `.2s ease-in-out`, hover radius 10→28px); hero CTA radius `.3s`; button focus: 2px brand200 outline (marketing) / inset rings (app).

## 3. Marketing sequences (JS-verified timings + VIEWED frames)

### 3.1 Hero checkout loop (`loopDelay:1000`, merchants reshuffled each pass; reduced-motion → static final state)

Logo pill morph (circle rotates 90°, x→20px, text fades, pill 100%→50% width, .5s) → card `scale(0→1)` .75s → merchant rows scroll 5×80px/2.4s with title/price crossfade → pay press `scale(.95)` .4s → card grows 222→284px .6s, email field rises, placeholder→typed `jane.diaz@example.com` (colour sweep `#171717→#5eee97→#171717`, .2s/char, 24ms stagger, focus border 1.5px `#00d66f`) → card →382px, payment-method accordion slides −184px/1.2s (delay .4) → press → button crossfades `Pay with Link`→`Confirm` (.1s) → lock + conic-mask spinner (32px, `#023b1e`, .5s linear infinite) → card collapses to 140px, fields exit +100px, **green paid-tick badge (52px) fades in .6s** → card scales out, logo morphs back. VIEWED frames: logo pill → Uber card (`Ride to airport $20.00`, next card peeking beneath, full-width green `Pay with ➤link`) → Perplexity Pro $20.00 (`assets/browser/linkcom-hero-*.png`). Card: 408×608, radius 28, padding 20, shadow `0 28px 56px rgba(23,23,23,.08)`. Pay button 55px, radius 10, ink-on-green (`#011e0f` on `#00d66f`).

### 3.2 Merchants orbit band

13 pills (Etsy, Article, Anthropic/Claude, MasterClass, Cursor, Kickstarter, Notion, OpenAI, Perplexity, Uber, Lovable, Midjourney, ElevenLabs) in a **velocity marquee** (`idleVelocity .4`, `initialVelocity 3`) inside a scroll-linked reveal: `useScroll ["start end","end end"]` → clip-path inset with corner radius 112→8px, container `y −250→0, scale .6→1`, title `x 50→0`; centred 100px green symbol; active pill = `round(y/90) mod 13` (VIEWED: "Write code with AI" lit at the disc equator, neighbours dimmed).

### 3.3 Feature accordion demos (sticky text left `top:96px`, stage right; `whileInView` fade .3s, top border `scaleX 0→1` .6s delay .2)

- **Wallet:** rows rise (y700→220, +0.5s), a 28px translucent cursor dot taps a row (bg→`#d4d4d4`, `scale(.96)`, .3s), container expands 226→424px, second tap, chevrons rotate ±90°, collapse.
- **Subscriptions:** phone rises 740→142 (.5s, delay .3), cursor tap → screen1 slides out/screen2 in, phone height 322→700.
- **Agent:** phone rises → approval sheet → Approve press `scale(.9→1)` .25s → slides −100% → Approved record rises 75→0.
- **Replay pill** on each stage (white, radius 999, 14px/500) restarts the sequence manually.

### 3.4 Manifesto word reveal

Per-word `whileInView`: opacity 0→1, y 8→0, **stagger 15ms/word**, .7s, ease `[.19,.1,.22,1]`; strong spans in brand green; hairline borders `scaleX` .8s; logo pill rotates −180°→0 sliding in (.6s, delay .5). VIEWED: closing line "Link is the wallet for what's next." trails off dimmer — the reveal mid-flight.

### 3.5 Shimmer text (agent heading)

Per-character spans, `animation: shimmerText .8s linear <800ms + 20ms·i> forwards`; keyframes: colour `text → #00c767 (50%) → text`. A green pulse sweeps left→right through "Give your agent a way to pay" letter by letter (VIEWED in computed styles).

### 3.6 Agents page

- **WebGL binary canvas** (three.js): 0/1 glyph sprites shaped by the **Link logo mask texture** (`link-logo-mask.png`), 3D simplex noise (`noiseAmp .56, scale 100, speed .6`), mouse-fluid brush (`fadeAmount .005`, intensity .3), colours `#07180e→#24342b`, radial mask fade — the "binary rain" resolves into the chevron mark (VIEWED frames: dot-matrix 1/0 field brightening toward centre).
- **Chat choreography:** agent messages type at **20ms/char** with .75s lead, 3-dot typing loader, 2s hold; on completion the chat column `translateY + blur(4px) + opacity .7` (1s) and fires the phone scene: chat bubbles (mono 10px, `#102419`) → phone rises `translateY(120px)` in `perspective:600px` → notification card → approval overlay (`#04180d`@75%) → **Face ID sheet** (150×150 radius 24 `#01170b`): clip reveal .3s, circle `strokeDashoffset` draw 1s, person scale .8→1 .3s, checkmark dash .75s → phone exits `translate3d(0,-300px,-400px)`, confirmation slides in. Loop resets by zeroing transforms.
- Copy-to-clipboard chips: spring `{bounce:.1, visualDuration:.2}` check pop; copied state resets after 4s; hover icon `scale(1.1)` stroke→`#5eee97`.
- **Built-by pill is draggable:** Motion drag, `dragElastic:.2`, spring `bounceStiffness:500, bounceDamping:20` — tactile physics on a decorative badge.

### 3.7 Protections graphic

440×330 white card (radius 28, shadow `0 11.9px 30.6px #17171714`) inside 849×640 stage: four 120px product tiles fan in (x = i·190+75, .4s stagger −.3s), green shield badges pop (delay .2+.2i), tiles 2–4 shrink to .5/fade as tile 1 expands to 400px revealing purchase text; rotating benefit list cycles y 0→−70→−140 (.4s) — "Price drop protection / No-fee returns / Coverage for loss, theft, or damage".

## 4. stripe.com/payments/link (merchant page — for contrast)

DOM phone animation (338×692 radius 48): full checkout form → Link panel "Use your saved information with Link" → SMS code → Ship-to Jane Diaz, 27 Fredrick Ave, Brothers OR 97712 → `Pay with [Link] •••• 9328`. Plus a canvas twilight gradient (blurple `#4436ff/#5566ff/#d679ff/#11efe3`), StackedCarousels (`.3s` fades, title bar `scaleY` .6s), header menu 250ms. No video/Lottie anywhere.

## 5. Reduced motion

Marketing: all loop sequences hard-set to final static states (durations 0) when `prefers-reduced-motion`; app tokens are CSS-variable driven so durations can zero centrally (Stripe HDS does exactly this: `--navigation-duration:0s` under the media query). Adopt the same: one media query zeroes `--duration*` and disables marquee/canvas/shimmer.
