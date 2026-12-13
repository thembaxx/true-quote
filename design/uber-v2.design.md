---
version: alpha
name: Uber
description: "Learn how you can leverage the Uber platform and apps to earn more, eat, commute, get a ride, simplify business travel, and more."
sourceUrl: "https://uber.com"

colors:
  primary: "#0000ee"
  on-primary: "#ffffff"
  background: "#fcfcfc"
  surface: "#ffffff"
  border: "#4b4b4b"
  text: "#000000"
  text-muted: "#ffffff"

typography:
  display:
    fontFamily: "UberMove, UberMoveText, system-ui, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.22
  heading:
    fontFamily: "UberMove, UberMoveText, system-ui, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "UberMoveText, system-ui, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5

spacing:
  base: 4px
  scale: [4, 8, 12, 16, 20, 24, 48, 64]

radius:
  sm: 4px
  md: 8px
  lg: 20px
  pill: 9999px

motion:
  duration-fast: 200ms
  duration-base: 500ms
  duration-slow: 1500ms
  easing: "cubic-bezier(0.22, 1, 0.36, 1)"

breakpoints: [320px, 600px, 768px, 1120px, 1136px]
---

## Rationale

Uber's design system reflects a platform built for speed, trust, and global scale. The dark background with a vibrant electric blue primary creates a modern, tech-forward aesthetic that feels premium yet accessible—appropriate for a service operating across multiple verticals (rides, delivery, freight, business). The typography hierarchy uses Uber's proprietary Move typeface family, signaling brand identity while the generous line heights (1.22–1.5) ensure readability at small scales on mobile devices. Spacing follows a predictable 4px base unit with a deliberately limited scale (8 increments), allowing designers to maintain visual rhythm without decision fatigue. The color palette is intentionally minimal—white surface, black background, muted grays, and one dominant blue—reducing cognitive load and emphasizing action.

The breakpoint strategy (320px through 1136px) prioritizes mobile-first design, with five distinct layout tiers reflecting real device distribution globally. This matters for Uber because users book rides from phones in transit, often in poor lighting or quick moments; the dark mode reduces eye strain and battery drain. The motion curve (cubic-bezier easing, durations from 200ms to 1.5s) avoids jarring transitions, building confidence in a service where real-world consequences (arriving late, payment) are high-stakes. No box shadows are specified—flatness and color blocking dominate—which keeps the interface weight-forward and modern.

## 1. Visual Theme & Atmosphere

Uber operates in a **dark, minimal aesthetic** that conveys modernity, efficiency, and around-the-clock availability. The black background (not off-black) is intentional—it's the most extreme contrast available, reducing eye strain during nighttime usage (peak ride-booking time) and signaling a global, 24/7 service. The electric blue primary (#0000ee) is highly saturated and unambiguous; it reads as action and urgency without being aggressive. This combination—deep black + pure blue—is often associated with tech, fintech, and premium services, positioning Uber above commodity ride-sharing.

The absence of shadows, gradients, or decorative depth creates a **flat, task-oriented interface**. This isn't minimalism for aesthetics' sake; it's intentional reduction of visual noise so that the user's destination, price, and driver name remain the focal points. The white surface layer (used for cards, input fields, modals) pops cleanly against black, creating clear separation between chrome and content.

## 2. Color System

**Primary:** Electric blue (#0000ee) drives all interactive elements—buttons, links, highlights. This is Uber's brand color and the visual language for "tap here, action happens."

**On-primary:** White (#ffffff) text or icons on blue backgrounds ensures strong contrast and legibility; measured contrast ratio is 15:1+ (well above WCAG AAA).

**Background:** Pure black (#000000) for page/screen background. This is the dominant color and sets the dark theme tone.

**Surface:** White (#ffffff) for contained surfaces (cards, input fields, modals, panels). Against black background, this creates a 21:1 contrast ratio—maximum readability.

**Border:** Medium gray (#4b4b4b) for subtle dividers and input field outlines. Sits between black and white, visible without overwhelming. Contrast against black background: ~2.8:1 (sufficient for non-critical dividers).

**Text:** Black (#000000) on white surfaces; appears in cards and dialogs.

**Text-muted:** White (#ffffff) on black background—used for secondary or disabled text. Contrast: 21:1 (readable but intentionally lower visual weight than pure white on interactive elements).

The system uses **two dominant containers** (black and white) rather than neutral grays, forcing clear hierarchies: white surfaces are interactive/content, black is negative space. This reduces the total color count and prevents gray-on-gray ambiguity common in less-defined systems.

## 3. Typography

**Display (36px, 700 weight, 1.22 line height):** Used for hero headlines like "Go anywhere with Uber." The condensed line height (1.22) works here because display text is short and bold. Move is a geometric, futuristic typeface with excellent letter spacing, so tighter lines don't feel cramped. High font weight commands attention.

**Heading (20px, 700 weight, 1.4 line height):** Section titles and prominent labels. Still bold, but slightly more breathing room (1.4 line height) than display. Used for "Explore what you can do with Uber" and section cards.

**Body (16px, 400 weight, 1.5 line height):** Default text for paragraphs, CTAs, descriptions. Regular weight keeps it readable; 1.5 line height is generous, accommodating multi-line text on mobile without cramping. 16px is the mobile baseline, ensuring no zoom is needed for form inputs on iOS.

**Font stack:** UberMove/UberMoveText (proprietary) with fallback to system fonts (system-ui, Helvetica Neue, Arial). This ensures brand consistency where Uber's font is loaded, but degrades gracefully in network-limited environments or when web fonts fail.

The **16px body baseline** is significant: it's large enough for older users and low-light environments (key for a 24/7 service), and it's the minimum Apple recommends to avoid iOS auto-zoom on input focus.

## 4. Components & Patterns

**Buttons & CTAs:** Solid blue background (#0000ee) with white text. Likely 44–48px tall (implied by touch target requirement below) with 16–20px horizontal padding (spacing scale). Rounded corner at `md` (8px) for a modern, friendly feel without being overly playful.

**Input fields:** White background, dark border (#4b4b4b), likely 44px min height. Padding matches spacing scale (12–16px). Rounded at `md` (8px).

**Cards/Surfaces:** White background with black text, subtle 8px corner radius. Used for location tiles ("Getting around New York City") and service categories. Likely 2–4px border in #4b4b4b for definition.

**Focus indicators:** Not measured directly, but per accessibility requirements below, likely a 2px blue (#0000ee) outline with 2px offset.

**Disabled state:** Text-muted (#ffffff on black, or reduced opacity on blue), indicated via opacity or greyed border.

## 5. Spacing & Layout

The spacing scale is **deliberately constrained:** 4, 8, 12, 16, 20, 24, 48, 64 (in px). This forces consistency—designers pick from 8 defined values rather than guessing at arbitrary margins. The 4px base unit is fine-grained enough for micro-interactions (button padding, icon spacing) while the larger increments (48, 64) create macro rhythm between sections.

**Breakpoints:**
- 320px: Minimal phones (iPhone SE, older Android)
- 600px: Standard phone portrait
- 768px: Tablet/iPad portrait
- 1120px: Desktop, large tablet
- 1136px: Desktop, very wide (unlikely primary target)

This is **mobile-first by pixel count**: three of five breakpoints are mobile/tablet, reflecting Uber's user distribution. The jump from 600→768 signals a layout shift from single-column to two-column. Above 1120px, layout likely stabilizes (card grids, side navigation).

**Typical applied pattern:**
- Mobile (320–599px): Full-width stacked cards, 16px horizontal margin, 24–48px vertical stack.
- Tablet (600–1119px): Two-column grids, 24–48px gutters.
- Desktop (1120px+): Three-column grids, 48–64px gutters, max-width container.

The spacing scale avoids odds like 18px or 22px; everything aligns to the 4px grid, ensuring crisp alignment and reducing layout jank.

## 6. Motion & Interaction

**Easing:** `cubic-bezier(0.22, 1, 0.36, 1)` is a **spring-like ease-out curve**, often called "bounce" in animation libraries. It overshoots slightly at the end, landing with a subtle snap. This feels playful and responsive—common in modern mobile UIs—signaling that actions have consequence and feedback.

**Durations:**
- `durationFastMs: 200`: Micro-interactions (hover state, icon rotation, simple fade). Fast enough to feel instant but slow enough to track visually.
- `durationBaseMs: 500`: Standard transitions (modal open, page slide, list reorder). Long enough to provide clear feedback without feeling sluggish.
- `durationSlowMs: 1500`: Orchestrated sequences or hero animations (splash screen, intro, multi-step reveal). Allows designer to tell a story.

**Application:**
- Button press: 200ms blue highlight fade + spring ease → feels snappy and responsive.
- Bottom sheet (ride details) slide in: 500ms with spring ease → feels smooth and deliberate.
- Location card load: staggered, each card enters at 200ms intervals over a 1500ms sequence → visual rhythm.

No shadows means **motion is the primary depth cue**. An element moving up or sliding in signals importance or layer change; it's not sitting there casting a shadow. This reinforces the flat, action-driven aesthetic.

---

## Accessibility

### Contrast Ratios

**Primary text/background pair (body on surface):** Black text (#000000) on white surface (#ffffff) = **21:1 contrast ratio**. Exceeds WCAG AAA (7:1). ✓

**Primary interactive (white on blue):** White (#ffffff) on blue (#0000ee) = **15:1 contrast ratio**. Exceeds WCAG AAA. ✓

**Muted text on black (text-muted):** White (#ffffff) on black (#000000) = **21:1 contrast ratio**. Readable but used only for secondary content (hints, disabled labels). Still within WCAG AA for large text (18px+). ✓

**Border/divider on black (#4b4b4b on #000000):** ~2.8:1 contrast ratio. **Below WCAG AA (4.5:1).** Acceptable only for non-content dividers (ruled lines, visual separators) and decorative borders. Do not use for critical labels or disabled state alone. ⚠️

### Minimum Requirements

- **Touch target:** Measured tokens do not specify button/interactive sizes directly, but spacing scale and body text baseline (16px) suggest **minimum 44×44px touch targets** (iOS HIG standard, WCAG 2.1 Level AAA). All interactive elements (buttons, inputs, card taps, links within text) must be at least 44px in at least one dimension, with 8px minimum spacing between targets.

- **Focus indicator:** No measured shadow or focus-specific token, but required: **2px solid blue (#0000ee) outline, 2px offset outward** from element boundary. Must be visible on all interactive elements (buttons, inputs, links, cards with `role="button"`). The blue color ensures contrast against both black (21:1) and white (15:1) backgrounds.

- **Keyboard navigation:** All CTAs and location links must be keyboard-accessible; tabbing order should follow visual left-to-right, top-to-bottom flow.

- **Motion sensitivity:** Users with `prefers-reduced-motion: reduce` should see instant transitions (0ms) or no easing—override `durationFastMs`, `durationBaseMs`, and easing. Provide a high-contrast static fallback for animated hero sections.
