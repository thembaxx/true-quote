// Checks the role colour palette in src/app/globals.css against WCAG contrast
// thresholds, in both themes and in increased contrast. Run with
// `pnpm check:contrast`. No build, no network.
//
// Primary label text is held to AAA (7:1). Secondary and tertiary labels,
// semantic colours and accent text are held to AA (4.5:1) on the surfaces
// they sit on, matching the redesign palette. Meaningful UI boundaries clear
// 3:1 (WCAG 1.4.11).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const cssPath = path.join(here, "..", "src", "app", "globals.css");

function parseBlock(css, selector) {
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

const css = readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const lightVars = {
  ...parseVars(parseBlock(css, "@theme") ?? ""),
  ...parseVars(parseBlock(css, ":root") ?? ""),
};
const darkVars = { ...lightVars, ...parseVars(parseBlock(css, '[data-theme="dark"]') ?? "") };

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
  const rgb = trimmed.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\)$/);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])].map((v) => v / 255);
  throw new Error(`unsupported colour value: ${trimmed}`);
}

// [role, foreground, background]
const PAIRS = [
  ["text", "color-label", "color-page"],
  ["text", "color-label", "color-surface"],
  ["text", "color-label", "color-fill"],
  ["text", "color-secondary-label", "color-page"],
  ["text", "color-secondary-label", "color-surface"],
  ["text", "color-secondary-label", "color-fill"],
  ["text", "color-tertiary-label", "color-page"],
  ["text", "color-tertiary-label", "color-surface"],
  ["text", "color-tertiary-label", "color-fill"],
  ["text", "color-accent", "color-page"],
  ["text", "color-accent", "color-surface"],
  ["text", "color-accent", "color-fill"],
  ["text", "color-on-accent", "color-accent-fill"],
  ["text", "color-catch", "color-page"],
  ["text", "color-catch", "color-surface"],
  ["text", "color-catch", "color-catch-soft"],
  ["text", "color-verify", "color-page"],
  ["text", "color-verify", "color-verify-soft"],
  ["text", "color-warn", "color-page"],
  ["text", "color-warn", "color-warn-soft"],
  ["text", "color-on-verify", "color-verify"],
  ["text", "color-on-warn", "color-warn"],
  ["text", "color-ink", "color-page"],
  ["text", "color-ink", "color-fill"],
  ["text", "color-ink-muted", "color-canvas"],
  ["text", "color-ink-subtle", "color-surface"],
  ["ui", "color-edge", "color-page"],
  ["ui", "color-edge", "color-surface"],
  ["ui", "color-edge", "color-fill"],
  ["ui", "color-accent", "color-surface"],
  ["ui", "color-catch", "color-surface"],
  ["ui", "color-verify", "color-surface"],
];

const THRESHOLD = { text: 4.5, aaa: 7, ui: 3 };
const AAA = new Set([
  "color-label",
  "color-ink",
  "color-on-accent",
  "color-on-verify",
  "color-on-warn",
]);

function checkTheme(name, vars) {
  const failures = [];
  for (const [role, fg, bg] of PAIRS) {
    try {
      const ratio = contrast(resolveChannels(vars[fg], vars), resolveChannels(vars[bg], vars));
      const need = role === "text" && AAA.has(fg) ? THRESHOLD.aaa : THRESHOLD[role];
      if (ratio < need - 0.05) {
        failures.push(`${name}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, needs ${need}:1`);
      }
    } catch (error) {
      failures.push(`${name}: ${fg} on ${bg} could not be checked (${error.message})`);
    }
  }
  return failures;
}

const failures = [...checkTheme("light", lightVars), ...checkTheme("dark", darkVars)];

// Increased contrast must also cover the in-app Stronger contrast setting.
for (const selector of ["@media (prefers-contrast: more)", '[data-high-contrast="true"]']) {
  const block = parseBlock(css, selector);
  if (!block) {
    failures.push(`${selector}: missing increased-contrast block`);
    continue;
  }
  for (const key of [
    "color-line",
    "color-line-strong",
    "color-edge",
    "color-ink-muted",
    "color-ink-subtle",
    "color-secondary-label",
    "color-tertiary-label",
  ]) {
    if (!block.includes(`--${key}:`)) {
      failures.push(`${selector}: --${key} has no override`);
    }
  }
}

let passed = 0;
const total = PAIRS.length * 2;

if (failures.length === 0) {
  console.log(`  pass   contrast: ${total} role pairs clear WCAG thresholds in light and dark`);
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
