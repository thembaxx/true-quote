# 04 — Design tokens (CSS, verbatim from production)

Two shipped token layers: **marketing** (`link-mkt-ssr-statics/assets/entry-*.css` `:root`) and the **app** (`link-statics-srv/assets/App-*.css`, 259 `--linkUi-*` tokens + legacy `--color*` aliases). Bundles are content-hashed and rotate — re-fetch from the live HTML `<link>` tags to re-verify.

## 1. Colour — Link brand scale (marketing `:root`)

| Token                     | Hex                               | Role                                                                          |
| ------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| `--colorBrand25`          | `#e6ffed`                         | palest tint                                                                   |
| `--colorBrand50`          | `#b3fecf`                         | tint                                                                          |
| `--colorBrand100`         | `#5eee97`                         | tint / shimmer mid in email sweep                                             |
| **`--colorBrand200`**     | **`#00d66f`**                     | **primary action bg, icon primary, focus outline, `::selection` (50% alpha)** |
| `--colorBrand300`         | `#00c767`                         | action text, shimmerText peak, "smarter"/"Link" accent words on white         |
| `--colorBrand400`         | `#00a355`                         | success-bubble end colour (app)                                               |
| `--colorBrand500`         | `#008545`                         | action text hover                                                             |
| `--colorBrand600/700/800` | `#006635` / `#034f28` / `#023b1e` | deep greens (loader `#023b1e`)                                                |
| `--colorBrand850`         | `#1e382b`                         | dark-section card surface, footer card, dark borders                          |
| **`--colorBrand900`**     | **`#011e0f`**                     | **dark page bg, text-on-action (ink on green), logo mark, dark headers**      |

Aliases: `--colorBackgroundAction: brand200`; `--colorTextActionPrimary: brand300` → hover `brand500`; `--colorTextOnAction: brand900`; `--colorBackgroundSurface: #fff`; `--colorBackgroundOffset: #fafafa` (neutral50). **Contrast (computed):** `#011E0F` on `#00D66F` = 9.09:1 ✓; `#00D66F` on white = 1.94:1 ✗ (never small green text on white); `#00C767` on white = 2.24:1 ✗; `#008545` on white = 4.73:1 ✓ (AA). Link breaks its own rule for the giant accent word in headlines (decorative, ≥48px) — copy the fill+dark-text pattern, not green body text.

## 2. Colour — neutrals + app semantics

Neutrals (both layers): `0 #ffffff · 50 #fafafa · 100 #f5f5f5 · 150 #e0e6eb (app border) · 200 #e5e5e5 · 300 #d4d4d4 · 400 #a3a3a3 · 500 #737373 · 600 #525252 · 700 #404040 · 800 #262626 · 900 #171717`.

App-layer semantics (`linkUi`): text primary `#171717`; secondary `#404040`; borders default `#d4d4d4`, selected `#171717` (focus = inset 1.5px ring, §03/05); **critical `#e61947`** (hover `#fa4a67`, dark text `#c0123c`); attention orange `#f7870f`. Buttons: primary = `#171717` bg/white text (hover adds `rgba(255,255,255,.09)` overlay); brand = `#00D66F` bg/ink text; secondary = `#F5F5F5` bg (hover `rgba(23,23,23,.03)` overlay); tertiary = white; critical = `#E61947`; **disabled = 50% opacity**; pressed = `scale(.99)`. Agents-page darks: bg `#011e0f`, stage `#01170b`, bubbles `#102419`, chips `#152d20`→hover `#173022`, muted-on-dark `#8c9992`, borders `#354c40`/`#1e382b`, WebGL `#07180e`→`#24342b`.

## 3. The mark

Wordmark lockup 78×26 (`_LinkLogo` SVG): solid circle r13 (green `#00d66f` in header variant; ink text) + black right-pointing chevron ">" cut into it + "Link" wordmark paths. Symbol-only 40×40. Variants: green (green circle/black mark), black (ink circle/white mark), white (white circle/ink mark). Wordmark hover: border → brand200 `.15s linear`. App icon: green squircle, black chevron ribbon with bevel highlight (§02). Favicon/app-icon PNGs confirm `#00d66f` field + `#011e0f` glyph, tile radius ≈25%.

## 4. Typography

**Matter** (Displaay, Martin Vácha) — only three weights exist: `--fontWeightNormal:400`, `Semibold:500`, `Bold:600`. `woff2-variations`, `font-display:swap`. **MatterMono** 400/500 for amounts, URLs, chat/agent text, codes. Root `letter-spacing:-.01em`, antialiased.

Marketing ramp (utility classes, fluid): `2Xl 88px/.9/−2.4px/500` → 80px ≤1440 → 60px/−1.8px ≤1024 → 48px ≤600 (hero H1); `Xl 64px/.96/−1.92` (dark-section H2); `Lg(Bold) 28px/1.04/−.56`; `Normal 20px/1.14`; `Md 18px/1.12` (= section body `--fontSectionBody 18/26`); `Sm 16px/1.2` (hero body 16/26, detail 16/24); `XSm 14px/1` (nav/buttons semibold); `XXSm 12px/1`. Tokens: `--fontHeroTitle 500 80/78`, `--fontSectionTitle 500 64/62`, `--fontSubsectionTitle 600 48/46`, `--fontCta 500 16/16`, `--fontLink 500 14/14`.

**App ramp (`linkUi`):** BodySm 12/16 · BodyMd 14/20 · BodyLg 16/24 · BodyXl 18/28; HeadingXs 16/24 · Sm 18/28 · Md 20/28 · Lg 24/32 · Xl 28/36. Weights: Regular **420** (variable-font value!), Medium 500, SemiBold 600. ⚠ The app freely uses 12–14px — below ClearCompare's 16px floor; adopt the _roles_, remap sizes up (§07).

Stripe corporate is a different system (Söhne var, weight 300 body, blurple `#533AFD` current wordmark, slate `#061B31`) — do not mix into a Link-based consumer UI. Matter is commercial-licensed; Stripe's CDN woff2s are their licensed copies (do not hotlink in production).

## 5. Radius, shadow, spacing, layout

**Marketing radii:** Xs 8 · Sm 10 · Md 16 · Lg 28 · Xl 90 · Pill 999. **App radii:** Sm 8 · Default 12 · iconSquared 16 · Rounded 100 · Full 9999. Patterns: nav bar 8; cards 16 (marketing panels) / 28 (hero mock outer, sheets); inputs 10–12; buttons 10 (nav) / pill (login Continue, footer CTAs); OTP boxes ~12.

**Shadows — one soft warm system, ink-tinted:** marketing card `0 28px 56px rgba(23,23,23,.08)`; hero sheet `0 25px 50px rgba(48,49,61,.08), 0 7.5px 17.5px rgba(48,49,61,.08), 0 2.5px 7.5px rgba(0,0,0,.12)`; popover `0 13px 27px -5px rgba(50,50,93,.25), 0 8px 16px -8px rgba(0,0,0,.3)`. App widget `0 10px 20px rgba(0,0,0,.04)` → hover `.08`; app scale Xs `0 1px 2px` black4% · Sm `0 1px 1px rgba(23,23,23,.12), 0 2px 5px .08` · Md `0 4px 16px` black8% · Lg `0 5px 15px .12, 0 15px 35px .08` · Xl = Lg + `0 50px 100px .08`.

**Spacing (app):** 2,4,6,8,10,12,14,16,20,24,28,32,36,40,44,45,48,56,60,64 (4px grid + micro steps). **Layout (marketing):** max 1800px, margin 64/gutter 16 (24/10 ≤1024, 12 ≤600), 24 cols → 12 → 8, header offset 96px. **Field height 55px** everywhere (marketing `--fieldHeight`, login email, hero pay button); OTP digit box 48px; bank-picker search 56px.
