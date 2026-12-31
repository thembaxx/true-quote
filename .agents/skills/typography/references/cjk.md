# CJK and Mixed Latin/CJK Typography

Read this file whenever the UI, docs, or copy includes Chinese, Japanese, or Korean text, alone or mixed with Latin text and numbers.

## 1. Put Latin Fonts First in the Stack

Always list the Latin typeface **before** CJK fonts in `font-family`. Browsers resolve characters left to right, so ASCII letters, punctuation, and digits render in the crisp Latin face (such as Inter or Geist), while CJK glyphs fall through to the CJK face.

```css
:root {
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif;
  --font-serif: "Newsreader", "Songti SC", "Noto Serif SC", "Source Han Serif SC",
    serif;
  --font-mono: "Paper Mono", "JetBrains Mono", ui-monospace, "PingFang SC",
    "Noto Sans SC", monospace;
}
```

Putting a CJK font first forces Latin characters and numbers to use the CJK font's inferior embedded ASCII glyphs and breaks `tabular-nums` consistency.

## 2. Measure, Leading, and Tracking for CJK

CJK glyphs are dense squares that fill nearly the full em box and lack Latin's natural ascender/descender whitespace. Latin defaults make CJK paragraphs feel cramped and dark.

| Property | Latin default | CJK / mixed-script rule | Why |
| --- | --- | --- | --- |
| Prose measure | `45ch–65ch` (`~640px`) | `30–40` full-width chars (`max-width: 36em` to `42em`, roughly `580px–672px` at `16px`) | `1ch` measures narrow `0`, not a full-width ideograph; 30–40 CJK chars keeps eye return effortless |
| Body `line-height` | `1.5–1.6` | `1.7–1.85` for prose; `1.5–1.6` for short UI copy | Square glyphs need extra vertical breathing room to lighten typographic color |
| `letter-spacing` | Negative on Inter/display (`-0.011em` to `-0.03em`) | `0em` to `+0.02em` on CJK (never negative) | Negative tracking causes adjacent full-width glyphs and punctuation to collide |
| Dense UI small floor | `11px` allowed for micro Latin labels | Keep readable CJK labels at `≥ 12px` (`13–14px` preferred for body UI) | Complex CJK strokes turn muddy below `12px` on standard displays |

If a design system applies negative tracking to a Latin display heading (e.g., `-0.03em`), scope it away from CJK locales with `:lang(zh)`, `:lang(ja)`, `:lang(ko)` or reset tracking to `0` on CJK headings.

## 3. Mixed Latin/CJK Spacing and Punctuation

- **Use CSS `text-autospace: normal`** (where supported in modern browsers) to add subtle optical breathing room (~1/8 em) between CJK ideographs and adjacent Latin/digit runs without corrupting source strings.
- **Do not inject literal ASCII spaces into UI labels or i18n keys by default** if your target browsers support `text-autospace` or if copy is copied/searched programmatically. If targeting older browsers in static Chinese editorial prose where optical separation is required and `text-autospace` is unavailable, apply spacing consistently at the content/build layer rather than mixing spaced and unspaced strings haphazardly.
- **Never add spaces around full-width CJK punctuation** (`，。：；！？（）《》「」`); full-width punctuation already carries built-in whitespace.
- **Keep full-width vs half-width punctuation consistent** within the same sentence: CJK prose uses full-width punctuation (`，。：`), while pure English phrases/code spans keep half-width punctuation.

## 4. Emphasis, Wrapping, and Perceived Size

- **Avoid `font-style: italic` on CJK UI text.** Most CJK sans fonts have no true italic cut, so browsers apply ugly synthetic oblique slanting. Emphasize CJK text with weight (`500`–`600`), color contrast, or corner/quotation marks (`「」` / `“”`) instead.
- **Line breaking**: use `word-break: normal; overflow-wrap: break-word;` paired with `line-break: strict;` (enforces CJK kinsoku rules so closing punctuation like `。`, `，`, `」` never starts a line). Avoid `word-break: break-all` because it chops embedded English words and URLs mid-word.
- **Regional glyph selection (`lang`)**: declare accurate `lang` attributes (`lang="zh-CN"`, `lang="ja"`, `lang="ko"`) on the root element and on localized labels inside language switchers so Han unification renders regional glyph shapes accurately.
- **Perceived size alignment**: CJK glyphs fill more of the em square than Latin lowercase letters, so CJK text can appear slightly taller/heavier next to a low x-height Latin font. Pair CJK with a generous x-height Latin sans (Inter, Geist) rather than a small x-height face, or calibrate the CJK `@font-face` with `size-adjust: 94%–96%` when using a custom web font.
- **Web font loading**: full CJK font files are several megabytes. Default to system CJK stacks in apps. When using a custom CJK face (such as LXGW WenKai or Noto Serif SC), always load it via dynamic `unicode-range` chunking (e.g., Google Fonts CSS2 or `cn-font-split`) and never bundle an unsplit `.woff2`.
