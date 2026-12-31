# Typefaces, Pairings, and Perceived Size

Read this file when choosing a typeface, pairing multiple fonts, or calibrating x-height across mixed scripts and inline code.

## How to Evaluate a Typeface for UI

Never pick a UI typeface from a foundry hero specimen. Test it on an actual full screen of real UI copy, then inspect the smallest menu, tab, and badge labels:

- **Disambiguation**: can you tell uppercase `I`, lowercase `l`, and digit `1` apart at `11–13px`?
- **Kerning traps**: do `r` and `n` stay clearly separated so `morning` never reads like `moming`?
- **Typographic color**: does a full paragraph read as an even, calm gray without patchy dark spots?

## Curated Typefaces

Start with **Inter** or **Geist** for default UI work unless the product explicitly calls for another voice.

- **Sans serif**: Inter, Geist, Söhne, Allo, PP Neue Montreal, Suisse Int'l
- **Serif**: Halant, Lora, Newsreader, Tiempos Text, PP Editorial New, Season Mix, ABC Arizona Serif, Signifier
- **Monospace** (code, keyboard shortcuts, version numbers): Berkeley Mono, Söhne Mono, Paper Mono, Operator Mono, MonoLisa

## Tested Pairings

| Pairing | Use case |
| --- | --- |
| Halant + Inter | Editorial headings with crisp UI body |
| Lora + Geist | Warm serif headings with modern geometric UI |
| Newsreader + Allo | Long-form writing / publication feel |
| Inter + Paper Mono | Developer UI with inline code, versions, and commands |

## Proportional Monospace Middle Ground

Pure monospace gives `i` and `m` the same width, which tires the eye in long prose. For writing apps or long-form technical essays that want a typewriter texture without pure monospace fatigue, prefer proportional-mono designs like **iA Writer Quattro** (wider `m`/`w` at 1.5 units, narrower `i`/`l` at 0.5 units) over pure Mono or Duo.

## Matching Perceived Size (x-height)

`font-size: 16px` sets the em square, not the visual height of lowercase letters. Two fonts at `16px` can look dramatically different in size and weight.

| Reference (`16px` Inter, x-height ~`8.7px`) | Native x-height at `16px` | Size needed to match Inter's perceived size |
| --- | --- | --- |
| Inter | `8.7px` | `16px` (baseline) |
| Atkinson Hyperlegible Next | `7.9px` | `~17.5px` |
| Halant | `7.3px` | `~19.2px` |
| Newsreader | `7.1px` | `~19.6px` |
| Paper Mono (inline `<code>`) | Visually wider/heavier | `14px` (`0.875em`) |

Apply these rules when mixing faces on the same line or page:

1. When pairing a low x-height serif (Halant, Newsreader) with Inter or Geist, increase the serif size by ~`15%–20%` or use CSS `font-size-adjust` where browser support fits.
2. Re-check line length after matching x-height: equal x-heights still produce different line widths because horizontal character proportions differ.
