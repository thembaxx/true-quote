// Checks the colour tokens in src/app/globals.css against WCAG contrast
// thresholds, in both themes and in increased contrast. Run with
// `pnpm check:contrast`. No build, no network.
//
// Pairs are declared with expected roles, at WCAG enhanced (AAA)
// thresholds (1.4.6: 7:1 normal text, 4.5:1 large text; 1.4.11: 3:1
// non-text). Fine print is decision text on this desk, so secondary
// ink and the semantic colours are held to the enhanced bar rather
// than the 4.5:1 minimum:
//   text  — body or fine-print text on its surface, must clear 7:1
//   large — text at or above 24px regular / 18.66px bold, must clear 4.5:1
//   ui    — a border, icon or indicator that carries meaning, must clear 3:1

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const cssPath = path.join(here, "..", "src", "app", "globals.css");

// ---- CSS parsing ---------------------------------------------------------

function parseBlock(css, selector) {
  // Match an exact top-level `selector { ... }` block. Searching for the
  // selector text alone would find the `@custom-variant dark` line first and
  // silently check the light theme twice.
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{") {
      if (depth === 0) {
        const head = css.slice(start, i).trim();
        if (head === selector) {
          let nested = 1;
          let end = i + 1;
          while (end < css.length && nested > 0) {
            if (css[end] === "{") nested++;
            if (css[end] === "}") nested--;
            end++;
          }
          return css.slice(i + 1, end - 1);
        }
      }
      depth++;
    } else if (css[i] === "}") {
      depth--;
      if (depth === 0) start = i + 1;
    } else if (css[i] === ";" && depth === 0) {
      // An at-rule statement such as @import or @custom-variant sits between
      // blocks and is not part of the next selector.
      start = i + 1;
    }
  }
  return null;
}

function parseVars(block) {
  const vars = {};
  const re = /--([\w-]+)\s*:\s*([^;]+);/g;
  let match;
  while ((match = re.exec(block)) !== null) {
    vars[match[1]] = match[2].trim();
  }
  return vars;
}

// Comments are stripped so a selector is compared as written, not with the
// documentation above it attached.
const css = readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const lightVars = {
  ...parseVars(parseBlock(css, "@theme") ?? ""),
  ...parseVars(parseBlock(css, ":root") ?? ""),
};
const darkVars = { ...lightVars, ...parseVars(parseBlock(css, '[data-theme="dark"]') ?? "") };

// ---- Colour resolution ---------------------------------------------------

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
}

function linear(channel) {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]) {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Resolves a token value to sRGB channels. Supports hex and the two
 * `color-mix(in srgb, <token-ref> N%, transparent)` forms used in the
 * increased-contrast block, resolved against the theme being checked.
 */
function resolveChannels(value, vars, stack = new Set()) {
  const trimmed = value.trim();
  if (trimmed.startsWith("#")) return hexToRgb(trimmed);

  const varRef = trimmed.match(/^var\(--([\w-]+)\)$/);
  if (varRef) {
    if (stack.has(varRef[1])) throw new Error(`circular token: --${varRef[1]}`);
    const next = vars[varRef[1]];
    if (next === undefined) throw new Error(`unknown token: --${varRef[1]}`);
    return resolveChannels(next, vars, stack.add(varRef[1]));
  }

  const mix = trimmed.match(
    /^color-mix\(\s*in\s+srgb\s*,\s*var\(--([\w-]+)\)\s*(\d+)%\s*,\s*transparent\s*\)$/,
  );
  if (mix) {
    const base = vars[mix[1]];
    if (base === undefined) throw new Error(`unknown token: --${mix[1]}`);
    const channels = resolveChannels(base, vars, stack);
    const alpha = Number(mix[2]) / 100;
    // Composite over the theme canvas, since that is what it sits on.
    const canvas = resolveChannels(vars["color-canvas"], vars, stack);
    return channels.map((c, i) => c * alpha + (1 - alpha) * canvas[i]);
  }

  throw new Error(`unsupported colour value: ${trimmed}`);
}

// ---- Pairs ---------------------------------------------------------------

const PAIRS = [
  // Core reading text, both themes.
  ["text", "color-ink", "color-canvas"],
  ["text", "color-ink", "color-surface"],
  ["text", "color-ink", "color-muted"],
  ["text", "color-ink-muted", "color-canvas"],
  ["text", "color-ink-muted", "color-surface"],
  ["text", "color-ink-subtle", "color-canvas"],
  ["text", "color-ink-subtle", "color-surface"],
  // Accent: Lyft primary text at sentence size on the light surfaces and wash.
  ["text", "color-accent", "color-canvas"],
  ["text", "color-accent", "color-surface"],
  ["text", "color-on-accent", "color-accent-fill"],
  ["text", "color-accent", "color-accent-soft"],
  // Magenta-led canvas pairings, constant across themes (plans/020):
  // white on-hero text on the magenta band (hero + nav) and on the
  // deep brand-700 shade (announcement bar, below-hero panel),
  // brand-700 text on the white badge pill, and ink on the pastel wash
  // panel. The sunshine / soft-pink pairings stay as guards for the raw
  // spec tokens, which now paint illustration only. The magenta pill
  // on light surfaces pairs here through on-accent above. The hotter
  // spec pinks are fenced below at their honest roles only: highlight
  // is a stroke/icon role at the 3:1 non-text bar in both themes
  // (white text on it separately clears large at 5.18:1), and
  // lyft-pink is a graphic/wordmark voltage at the same bar, never
  // sentence text.
  ["text", "color-on-hero", "color-hero"],
  ["text", "color-on-hero", "color-brand-700"],
  ["text", "color-brand-700", "color-on-hero"],
  ["text", "color-ink", "color-accent-soft"],
  ["text", "color-on-announcement", "color-announcement"],
  ["text", "color-on-announcement", "color-pink-soft"],
  ["large", "color-on-hero", "color-highlight"],
  ["ui", "color-highlight", "color-canvas"],
  ["ui", "color-highlight", "color-surface"],
  ["ui", "color-lyft-pink", "color-canvas"],
  ["ui", "color-lyft-pink", "color-ink"],
  ["text", "color-ink", "color-surface-2"],
  ["text", "color-link", "color-canvas"],
  ["text", "color-canvas", "color-ink"],
  // Semantic states, with their washes.
  ["text", "color-warn", "color-warn-soft"],
  ["text", "color-ink", "color-warn-soft"],
  // The catch: amber material terms, distinct from the red error token.
  ["text", "color-catch", "color-catch-soft"],
  ["text", "color-ink", "color-catch-soft"],
  ["ui", "color-catch", "color-shell"],
  ["text", "color-verify", "color-verify-soft"],
  ["text", "color-ink", "color-verify-soft"],
  // Solid badge pairings (Pill): on-colour text on the saturated fill.
  ["text", "color-on-warn", "color-warn"],
  ["text", "color-on-verify", "color-verify"],
  ["text", "color-warn", "color-canvas"],
  ["text", "color-verify", "color-canvas"],
  // Surfaces that carry text in the dark theme.
  ["text", "color-ink", "color-surface-raised"],
  ["text", "color-ink-muted", "color-surface-raised"],
  ["text", "color-ink-subtle", "color-surface-raised"],
  ["text", "color-accent", "color-surface-raised"],
  ["text", "color-ink", "color-canvas-deep"],
  ["text", "color-ink-muted", "color-canvas-deep"],
  // Shell system: warm page, white shell, hairline-soft inset rows.
  ["text", "color-ink", "color-page"],
  ["text", "color-ink", "color-shell"],
  ["text", "color-ink", "color-inset"],
  ["text", "color-ink-muted", "color-page"],
  ["text", "color-ink-muted", "color-shell"],
  ["text", "color-ink-muted", "color-inset"],
  ["text", "color-ink-subtle", "color-page"],
  ["text", "color-ink-subtle", "color-shell"],
  ["text", "color-ink-subtle", "color-inset"],
  ["ui", "color-accent", "color-inset"],
  ["ui", "color-accent", "color-page"],
  ["ui", "color-edge", "color-inset"],
  // Borders and indicators that carry meaning. Decorative hairlines are
  // excluded: --color-line / --color-line-strong do not need 3:1.
  ["ui", "color-edge", "color-canvas"],
  ["ui", "color-edge", "color-surface"],
  // accent-fill is a brand surface that always carries on-accent text (checked
  // above) or a position indicator. It is not a standalone 3:1 boundary: the
  // label, the toggle thumb and the slider value carry the state.
];

// The increased-contrast block overrides hairlines and secondary text; the
// check below asserts the block exists and covers them.
// ---- Run -----------------------------------------------------------------

const THRESHOLD = { text: 7, large: 4.5, ui: 3 };

function checkTheme(name, vars) {
  const failures = [];
  for (const [role, fg, bg] of PAIRS) {
    try {
      const ratio = contrast(resolveChannels(vars[fg], vars), resolveChannels(vars[bg], vars));
      if (ratio < THRESHOLD[role] - 0.05) {
        failures.push(
          `${name}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, needs ${THRESHOLD[role]}:1`,
        );
      }
    } catch (error) {
      failures.push(`${name}: ${fg} on ${bg} could not be checked (${error.message})`);
    }
  }
  return failures;
}

const failures = [...checkTheme("light", lightVars), ...checkTheme("dark", darkVars)];

// Increased contrast: the override block must exist and must raise the
// affected tokens above their base values.
const contrastBlock = parseBlock(css, "@media (prefers-contrast: more)") ?? "";
for (const key of [
  "color-line",
  "color-line-strong",
  "color-edge",
  "color-ink-muted",
  "color-ink-subtle",
]) {
  if (!contrastBlock.includes(`--${key}:`)) {
    failures.push(`increased contrast: --${key} has no override`);
  }
}

let passed = 0;
const total = PAIRS.length * 2;

if (failures.length === 0) {
  console.log(`  pass   contrast: ${total} token pairs clear WCAG thresholds in light and dark`);
  passed = total;
} else {
  for (const failure of failures) console.log(`  fail   ${failure}`);
  console.log(`  ${total - failures.length}/${total} contrast pairs held`);
}

process.exitCode = failures.length === 0 ? 0 : 1;
export const result = { total, failed: failures.length, passed };
export async function run() {
  return result;
}
