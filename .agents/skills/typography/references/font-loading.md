# Font Loading, CLS Prevention, and Subsetting

Read this file when loading custom web fonts, preventing layout shift during FOUT, subsetting font files, or styling multilingual/language-switcher menus.

## 1. Prevent Layout Shift (CLS) on Font Swap

When a fallback font is wider or taller than the web font, headings wrap differently and push content down until the web font arrives. Pair every custom `@font-face` with a tuned fallback `@font-face` using metric overrides:

```css
@font-face {
  font-family: "Newsreader Fallback";
  src: local("Georgia");
  size-adjust: 95%;
  ascent-override: 97%;
  descent-override: 25%;
  line-gap-override: 0%;
}

body {
  font-family: "Newsreader", "Newsreader Fallback", Georgia, serif;
}
```

- Tune `size-adjust` first to match average glyph width so line breaks stay put when the web font swaps in.
- Add `ascent-override` and `descent-override` to match vertical metrics. Older Safari versions (before 27.3) ignore ascent/descent overrides and rely on `size-adjust` alone, so never leave `size-adjust` uncalibrated.
- In Next.js (`next/font`) or Vite/Astro setups with font metric plugins (such as `fontaine` / `@capsizecss/metrics`), let the framework generate fallback metrics automatically instead of hand-guessing percentages.

## 2. Shrink Payload with Subsetting and `unicode-range`

- **Static / fixed copy (landing pages, hero display fonts)**: subset the font file to only the characters actually rendered on the page so the web font arrives before the user notices a swap.
- **Dynamic copy (apps, docs, blogs)**: split the font by script using `unicode-range` (for example, Latin vs Latin-Extended vs Greek vs Cyrillic) so an English article only downloads the Latin chunk.

```css
@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-latin.woff2") format("woff2");
  font-weight: 100 900;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA,
    U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF,
    U+FFFD;
}
```

## 3. Never Let a Language Switcher Trigger Unused Script Downloads

A single word like `Ελληνικά`, `日本語`, or `한국어` inside a language dropdown causes the browser to download the entire Greek, Japanese, or Korean `unicode-range` subset on every page load, even for users who never open the menu.

Set language switcher menus and localized language names in the system font stack instead of the custom web font:

```css
.language-switcher {
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
    sans-serif;
}
```
