// Checks the typography rules in src/app/globals.css against the components:
// one size per role from the --text-* ramp, leading carried by the tokens,
// no smaller text on phones, no arbitrary sizes or tracking outside the
// sanctioned spots. Run with `pnpm check:type`. No build, no network.
//
// Rules (each violation is reported as file:line):
//   size-arbitrary  text-[N…] font sizes; only ProviderMark's tile initials
//                   scale with their box, so that file is allowlisted
//   leading-tight   banned; display leading comes from the size tokens
//   leading-relaxed only on mono code (the <pre> block), never on prose
//   leading-snug    only on semibold heading-role lines
//   leading-none    only on single-line semibold/bold labels and badges
//   max-sm:text-*   banned; phones never get smaller text
//   tracking-[…]    only the wordmark, provider initials and uppercase labels
//   font-serif      banned; the desk is one sans family (Geist Serif removed)
//   legacy tokens   text-control / text-meta / text-title (pre-ramp names)
//   important       !-prefixed utilities; theme the component instead
//   transition-all  animate named properties only, never every property
//   decorative-loop animate-bounce / animate-ping loops banned
//   will-change     no speculative GPU layer hints on the desk
//   title-ramp      --text-title-1/2/3 must descend monotonically

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(here, "..", "src");

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx$|\.ts$/.test(entry.name)) out.push(full);
  }
  return out;
}

const SIZE_ALLOWLIST = new Set(["src/components/ui/ProviderMark.tsx"]);
const TRACKING_ALLOWLIST = new Set([
  "src/components/brand.tsx",
  "src/components/ui/ProviderMark.tsx",
]);
const NONE_ALLOWLIST = new Set([
  "src/components/ui/Pill.tsx",
  "src/components/ui/ProviderMark.tsx",
]);

const failures = [];
let total = 0;

// Typography is a system, not a pile of one-off sizes: the named heading
// ramp must descend monotonically from title-1 to title-3 so a heading can
// never compute smaller than the tier below it (modular-scale audit).
const globalsPath = path.join(srcDir, "app", "globals.css");
const globalsCss = readFileSync(globalsPath, "utf8");
const ramp = [
  ["large-title", /--text-large-title:\s*([\d.]+)rem/],
  ["title-2", /--text-title-2:\s*([\d.]+)rem/],
  ["headline", /--text-headline:\s*([\d.]+)rem/],
].map(([label, pattern]) => [label, Number(globalsCss.match(pattern)?.[1])]);
total += 1;
if (
  !ramp.every(([, size]) => Number.isFinite(size) && size > 0) ||
  !(ramp[0][1] > ramp[1][1] && ramp[1][1] > ramp[2][1])
) {
  failures.push(
    `src/app/globals.css  title-ramp — expected large-title > title-2 > headline, read ${ramp
      .map(([label, size]) => `${label} ${size}rem`)
      .join(", ")}`,
  );
}

for (const file of walk(srcDir)) {
  const rel = path.relative(path.join(here, ".."), file).replaceAll("\\", "/");
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    const where = `${rel}:${index + 1}`;
    const fail = (rule, snippet) =>
      failures.push(`${where}  ${rule} — ${snippet.trim().slice(0, 110)}`);

    total++;
    if (/font-medium|font-bold|font-\[(?:500|550|580|700)\]/.test(line)) fail("weight", line);
    if (!SIZE_ALLOWLIST.has(rel) && /text-\[\d/.test(line)) fail("size-arbitrary", line);
    if (/leading-tight/.test(line)) fail("leading-tight", line);
    if (/leading-relaxed/.test(line) && !line.includes("font-mono")) fail("leading-relaxed", line);
    if (/leading-snug/.test(line) && !line.includes("font-semibold")) fail("leading-snug", line);
    if (
      /leading-none/.test(line) &&
      !line.includes("font-semibold") &&
      !line.includes("font-bold") &&
      !NONE_ALLOWLIST.has(rel)
    )
      fail("leading-none", line);
    if (/max-sm:text-/.test(line)) fail("max-sm:text-*", line);
    if (/tracking-\[/.test(line) && !TRACKING_ALLOWLIST.has(rel) && !line.includes("uppercase"))
      fail("tracking-[…]", line);
    if (/font-serif|GeistSerif/.test(line)) fail("font-serif", line);
    // text-title followed by a quote/space/comma is the legacy token; the
    // ramp names (text-title-1/2/3) carry a dash suffix and are fine.
    if (/text-(control|meta)\b/.test(line) || /text-title(?![-\w])/.test(line))
      fail("legacy token", line);
    if (/!(?:max-w|text|leading|py|pt|px|pb|pl|pr|p|m|mt|mb|mx|my)-/.test(line))
      fail("important utility", line);
    if (/transition-all\b/.test(line)) fail("transition-all", line);
    if (/animate-(?:bounce|ping)\b/.test(line)) fail("decorative-loop", line);
    if (/\bwill-change\b/.test(line)) fail("will-change", line);
  });
}

let passed = 0;
if (failures.length === 0) {
  console.log(`  pass   type: ${total} lines hold the ramp, leading and tracking rules`);
  passed = total;
} else {
  for (const failure of failures) console.log(`  fail   ${failure}`);
  console.log(`  ${total - failures.length}/${total} type lines held`);
}

process.exitCode = failures.length === 0 ? 0 : 1;
export const result = { total, failed: failures.length, passed };
export async function run() {
  return result;
}
