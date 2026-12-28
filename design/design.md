# QuoteDesk — Next.js & Tailwind CSS Design System

For the native SwiftUI experience, see the [iOS & iPadOS design system](ios/design.md).

Source brief supplied 2026-12-11 (sections 1–5 verbatim in substance). Section 6 records how it reconciles with the shipped system in `src/app/globals.css`, `design/quote-desk-rebuild-plan.md`, and `design/redesign-plan.md` — where they conflict, the shipped decisions stand unless superseded explicitly.

## 1. Brand Philosophy & Design Principles
QuoteDesk brings Origin Financial's calm, gallery-like aesthetic to transparent South African financial comparisons (medical aid, car & asset cover, personal loans, and credit cards).

* **Calm & High-Trust:** Replace aggressive insurance/loan sales banners with serene monochrome surfaces, warm editorial serif headlines, and understated semantic indicators.
* **"See the Catch First" Hierarchy:** Co-payments, excesses, and initiation fees lead at the top of every comparison card using high-contrast badges before the monthly Rand (`R`) premium.
* **Gallery-Like Surface Stepping:** Avoid heavy CSS `box-shadow` elevation. Establish depth through tonal stepping between obsidian/alabaster canvases, stepped card containers, and high-contrast focal cards.
* **Prompt-First Comparison:** Users describe their comparison needs in plain language via an embedded conversational prompt bar with instant example chips—no account or phone number required.

## 2. CSS Variables & Tailwind Token Architecture

Define semantic tokens in `app/globals.css` and map them in `tailwind.config.ts` (or `@theme` in Tailwind v4) so dark and light modes switch cleanly via `class` or `data-theme`.

### `app/globals.css`
```css
@layer base {
  :root {
    /* Light Mode — Warm Alabaster & Paper */
    --bg-canvas: #F7F6F2;
    --bg-surface-1: #FFFFFF;
    --bg-surface-2: #EFECE6;
    --bg-surface-elevated: #141517;
    --bg-glass-nav: rgba(247, 246, 242, 0.82);

    --text-primary: #111214;
    --text-secondary: #5C5E62;
    --text-tertiary: #8A8D91;
    --text-inverse: #FFFFFF;

    --border-subtle: rgba(0, 0, 0, 0.08);
    --border-strong: rgba(0, 0, 0, 0.16);

    /* Semantic & "Catch" Callout Accents */
    --accent-positive: #16A34A;
    --accent-catch: #D97706;      /* Highlights excesses, co-payments, initiation fees */
    --accent-negative: #DC2626;
  }

  .dark {
    /* Dark Mode — Signature Origin Obsidian & Stepped Charcoal */
    --bg-canvas: #0F1011;
    --bg-surface-1: #1A1B1D;
    --bg-surface-2: #2E2E2E;
    --bg-surface-elevated: #CACACA;
    --bg-glass-nav: rgba(15, 16, 17, 0.78);

    --text-primary: #F5F5F7;
    --text-secondary: #9A9CA0;
    --text-tertiary: #636569;
    --text-inverse: #000000;

    --border-subtle: rgba(255, 255, 255, 0.08);
    --border-strong: rgba(255, 255, 255, 0.18);

    --accent-positive: #4ADE80;
    --accent-catch: #FBBF24;
    --accent-negative: #F87171;
  }
}
```

### `tailwind.config.ts` Extension
```ts
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: {
          1: 'var(--bg-surface-1)',
          2: 'var(--bg-surface-2)',
          elevated: 'var(--bg-surface-elevated)',
        },
        glass: 'var(--bg-glass-nav)',
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          tertiary: 'var(--text-tertiary)',
          inverse: 'var(--text-inverse)',
        },
        line: {
          subtle: 'var(--border-subtle)',
          strong: 'var(--border-strong)',
        },
        status: {
          positive: 'var(--accent-positive)',
          catch: 'var(--accent-catch)',
          negative: 'var(--accent-negative)',
        },
      },
      fontFamily: {
        serif: ['var(--font-editorial)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      borderRadius: {
        card: '1.25rem',   // 20px
        subcard: '0.875rem', // 14px
      },
    },
  },
};
export default config;
```

## 3. Next.js Typography Setup (`next/font`)

Pair an editorial serif (such as `Instrument Serif` or `Newsreader` as an open-source stand-in for `Lyon Display`) with `Inter` / `Plus Jakarta Sans` (stand-in for `Suisse Int'l`) and `Roboto Mono` for rate-table dates, excesses, and ZAR figures.

```tsx
// app/layout.tsx
import { Newsreader, Inter, Roboto_Mono } from 'next/font/google';

const editorial = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-editorial',
});

const sans = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
});

const mono = Roboto_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
});
```

### Typography Utility Classes

| Role | Tailwind Classes | Usage |
| :--- | :--- | :--- |
| **Hero Headline** | `font-serif text-4xl sm:text-5xl tracking-tight leading-[1.1] text-ink-primary` | *"A smarter way to compare."* |
| **Monthly Price (ZAR)** | `font-sans font-medium text-3xl tracking-tight tabular-nums` | `R2 450/pm` aligned vertically across cards |
| **Section Heading** | `font-serif text-2xl sm:text-3xl tracking-tight text-ink-primary` | *"Every figure traces to a dated rate table."* |
| **Card Title** | `font-sans font-medium text-base text-ink-primary` | Plan or insurer name |
| **Body Copy** | `font-sans text-[15px] leading-relaxed text-ink-secondary` | Plainspoken catch explanations & privacy notes |
| **Rate & Catch Tag** | `font-mono text-[11px] uppercase tracking-wider` | `RATE TABLE: 2026-12-01`, `EXCESS: R5 000` |

## 4. Core Web & Mobile-Responsive Components

### A. Sticky Glass Header (`backdrop-blur-xl`)
* **Tailwind:** `sticky top-0 z-40 h-16 bg-glass backdrop-blur-xl border-b border-line-subtle`
* **Layout:**
  * **Left:** QuoteDesk 4-circle converging mark (`24px`, `1.5px` stroke) + `QuoteDesk` wordmark.
  * **Center/Right:** Minimal text links (`How it works`, `Data & privacy`) in `text-sm text-ink-secondary hover:text-ink-primary transition-colors`.
  * **Trust Pill:** `font-mono text-[11px] px-2.5 py-1 rounded-full bg-surface-2 text-ink-secondary` showing `"RATE TABLES DATED · DEC 2026"`.

### B. Conversational Comparison Prompt Box ("Ask Once")
* **Container:** `w-full max-w-2xl mx-auto rounded-card bg-surface-1 border border-line-subtle p-3 sm:p-4 focus-within:border-line-strong transition-colors`
* **Textarea:** `w-full bg-transparent resize-none font-sans text-base text-ink-primary placeholder:text-ink-tertiary focus:outline-none`
  * Placeholder: `"Describe what you need to compare"`
* **Prompt Example Chips (Prefill Triggers):**
  * Horizontal scroll on mobile (`flex gap-2 overflow-x-auto no-scrollbar py-2`)
  * Chip style: `shrink-0 rounded-full bg-surface-2 hover:bg-surface-elevated hover:text-ink-inverse px-3.5 py-1.5 text-xs font-sans text-ink-primary transition-colors cursor-pointer`
  * Default chips:
    1. `Medical aid 2 adults · 2 children`
    2. `Car cover R250 000`
    3. `Personal loan R50 000 · 36 months`
* **Submit Action:** Full-pill button `rounded-full bg-surface-elevated text-ink-inverse px-5 py-2 text-sm font-medium` (`Compare side by side`).

### C. Side-by-Side Comparison Deck & Cards ("See the Catch First")
* **Responsive Layout:**
  * **Desktop (`md:grid-cols-3 gap-4`):** Three-column stepped comparison grid.
  * **Mobile (`flex snap-x snap-mandatory overflow-x-auto gap-3 px-4`):** Horizontal swipeable deck pager with subtle card scaling on the active centered card.
* **Card Anatomy (`rounded-card bg-surface-1 border border-line-subtle p-5 flex flex-col justify-between`):**
  1. **Top — The Catch Callout (Leads Before Price):**
     * Highlight box: `rounded-subcard bg-surface-2 p-3 mb-4 border-l-2 border-status-catch`
     * Label: `font-mono text-[11px] uppercase tracking-wider text-status-catch` (`THE CATCH · CO-PAYMENT / EXCESS`)
     * Copy: `font-sans text-sm font-medium text-ink-primary mt-1` (e.g., *"R7 500 flat excess on all claims; 20% co-payment on non-network hospitals."*)
  2. **Middle — Plan Name & Monthly ZAR Price:**
     * Provider & plan title (`text-base font-medium text-ink-primary`)
     * Monthly price (`text-3xl font-medium tabular-nums tracking-tight text-ink-primary mt-2`)
  3. **Bottom — Rate Table Provenance & Opt-In Callback:**
     * Provenance badge: `font-mono text-[11px] text-ink-tertiary` (`Source: 2026-12 Rate Table · Verify`)
     * Callback toggle: `off` by default (`text-xs text-ink-secondary`) — *"One callback, only if you ask"*.

### D. High-Contrast Focal Card (Best-Fit / Lowest-Catch Callout)
* Uses `--bg-surface-elevated` (`#CACACA` in Dark Mode, `#141517` in Light Mode) with `text-ink-inverse` to visually anchor the top-recommended or lowest-catch option without needing colorful badges.

## 5. Page Layout & Section Flow (`app/page.tsx`)

1. **Skip Link & Glass Top Nav:** Accessible `"Skip to the comparison"` anchor (`sr-only focus:not-sr-only`) + sticky glass header.
2. **Editorial Hero & Prompt Input (`py-14 sm:py-20`):**
   * Provenance eyebrow (`Every figure traces to a dated rate table · Read more`)
   * Editorial serif H1 (`A smarter way to compare.`)
   * Subtitle (`Medical aid, car cover and personal loans, side by side. See the catch first.`)
   * Interactive prompt box + clickable example pills
   * Privacy reassurance (`No account or phone number needed to compare. One callback, only if you ask.`)
3. **Comparison Workspace (`#comparison`):**
   * Active query summary bar + filter pills (`Lowest Catch`, `Lowest Monthly`, `Zero Excess`)
   * Responsive 3-card comparison deck (Desktop grid / Mobile snap-scroll deck)
4. **Trust & Methodology Pillars (`grid-cols-1 md:grid-cols-2 gap-4`):**
   * Two stepped `--bg-surface-1` cards detailing *Dated Rate Tables* and *Zero-Spam Privacy*.

---

## 6. Reconciliation with the shipped system (2026-12-11)

The shipped desk already implements most of this brief in its own token names (Tailwind v4 `@theme` in `src/app/globals.css`, dark via `data-theme` + `@custom-variant`, Geist only). Adopted or already-equivalent:

- **Catch vs. error split (adopted).** New `--color-catch` / `--color-catch-soft` tokens (burnt amber `#9a3412` on `#fdf3e3` light; `#fbbf24` on `#2e2113` dark) now carry every catch surface: `Callout` catch tone, `CatchBlock`, excess spotlight, offer-detail and saved-quote catch blocks, inline result catch label. Errors keep crimson `--color-warn`. Pairs added to `scripts/contrast-check.mjs` (104 pairs, both themes). This closes the open rebuild-plan item "Keep the catch visually distinct from generic errors."
- **Glass sticky header, nav links, skip link** — shipped (`DeskHeader`, skip link in `src/app/page.tsx`).
- **Prompt box + example chips + privacy line** — shipped verbatim (`EmptyState`, `ENTRY_SUGGESTIONS`, `ENTRY_TRUST_LINE`).
- **Catch-first card anatomy, provenance line, mobile snap deck / desktop grid** — shipped (`OfferCardShell`, `SectionGrid`); shipped catch copy is stronger (16px full ink, amounts bolded) than the brief's 14px.
- **Callback opt-in, off by default** — shipped in the lock sheet, where consent is recorded only with the saved summary; deliberately not a card toggle.

Deliberate divergences (recorded decisions win; override explicitly to change):

- **Fonts:** Geist + Geist Mono only; all serif usage was removed by decision (`design/quote-desk-rebuild-plan.md` §3, enforced by the type-ramp check). No Newsreader/Inter/Roboto.
- **Mechanism & names:** `data-theme` + `@custom-variant dark`, `--color-*` tokens (the contrast script parses these names). No `.dark` class, no `tailwind.config.*`, no token renames.
- **Type floors:** body 17px, callout/catch 16px, captions 14px (`AGENTS.md`). The brief's 15px body and 11px tags sit below the floor.
- **Header trust pill:** omitted — provenance lives in the hero trace line to keep the 44px header compact, and the tables are the 2025 vintage; a "DEC 2026" pill would invent a date.
- **Filter pills (§5.3):** deferred. Cards already rank cheapest-first with a Cards/Table toggle; per-card filters (e.g. "Zero Excess") would mislead on mixed decks.
- **Inverted focal card (§4D):** deferred. Rank 1 is anchored by accent border + pill; an inverted elevated surface needs its own worst-case-data pass before it can carry catch/provenance blocks safely.
- **Methodology pillars (§5.4):** the desk has no landing page by decision; methodology lives on `/data-usage`, `/help`, and `/privacy`.
