// Enforces the rules AGENTS.md used to state in prose, so the prose can go.
// Each failure names the executable source of truth: a check, a schema, a file.
// Run with `pnpm check:agents` (also part of `pnpm check`). No model, no network.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/* ------------------------------------------------------------------ *
 * Pure predicates. Each has a fixture below, so a rule that silently
 * stops matching fails here instead of passing everything.
 * ------------------------------------------------------------------ */

/** "@scope/pkg/sub" -> "@scope/pkg", "pkg/sub" -> "pkg". */
export function packageOf(specifier) {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

/** The only non-local packages src/ may import. Adding one is a policy change. */
export const ALLOWED_PACKAGES = new Set([
  "react",
  "react-dom",
  "next",
  "zod",
  "ai",
  "motion",
  "clsx",
  "tailwind-merge",
  "class-variance-authority",
  "geist",
  "jspdf",
  "tesseract.js", // On-device OCR for image-only quote pages.
  "pdfjs-dist", // Local text extraction only, loaded on file selection.
  "@json-render/core",
  "@json-render/react",
  "@ai-sdk/google",
  "@ai-sdk/react",
  // Type-only: the LanguageModelV4 provider interface the Flovia fallback
  // model implements (src/lib/flovia-model.ts). No runtime code is imported.
  "@ai-sdk/provider",
  "@phosphor-icons/react",
  // Operator-installed web analytics in the root layout (Vercel, PR #3): a counter
  // component only, no UI primitives. Recorded here so the allowlist stays the policy.
  "@vercel/analytics",
  "@radix-ui/react-checkbox",
  "@radix-ui/react-dialog",
  "@radix-ui/react-radio-group",
  "@radix-ui/react-switch",
  "@radix-ui/react-accordion",
  // MDX pilot (plans/019): @next/mdx and @mdx-js/loader are config-time
  // only (next.config.ts, outside src/); @mdx-js/react provides the MDX
  // runtime provider, and "mdx" is the type-only MDXComponents interface
  // src/mdx-components.tsx imports. Copied mdxcn components use only
  // react, motion and @/lib/utils, already allowed above.
  "@next/mdx",
  "@mdx-js/loader",
  "@mdx-js/react",
  "mdx",
]);

/** A second component system, however small, is the thing the policy forbids. */
export const BANNED_COMPONENT_SYSTEMS = new Set([
  "@ui-sdk",
  "@headlessui/react",
  "@mantine/core",
  "@chakra-ui/react",
  "antd",
  "@mui/material",
  "@base-ui/react",
  "@ariakit/react",
  "@react-aria/button",
  "@nextui-org/react",
  "@heroui/react",
  "@radix-ui/themes",
  "react-icons",
  "lucide-react",
  "@heroicons/react",
  "@tabler/icons-react",
]);

/** Anything that ships icons must be the one icon set. */
export function isIconPackage(name) {
  return /icon/i.test(name) || ["lucide-react", "react-icons", "@heroicons/react"].includes(name);
}

/**
 * Raw inline `<svg>` is only for brand art, charts, illustrations and
 * progress rings; icons come from @phosphor-icons/react.
 */
export const RAW_SVG_ALLOWED = new Set([
  "src/app/global-error.tsx",
  "src/components/BalanceChart.tsx",
  "src/components/DecisionTools.tsx",
  "src/components/NewChatDrag.tsx",
  "src/components/ScenarioExplorer.tsx",
  "src/components/VoiceBloom.tsx",
  "src/components/brand.tsx",
  "src/components/ui/EditorialSpot.tsx",
  "src/components/ui/Ring.tsx",
  "src/lib/og-card.tsx",
]);

export function usesRawSvg(source) {
  return /<svg[\s>]/i.test(source);
}

/** "six components" / "6 cards" in prose is a copy of the catalog that drifts. */
export function componentCountClaim(markdown) {
  return markdown.match(
    /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:catalog\s+|card\s+)?components\b/i,
  )?.[0];
}

/** The repo pins pnpm; a doc that says `npm run` sends the reader to the wrong tool. */
export function wrongPackageManager(markdown) {
  return markdown.match(/\bnpm(?:\.cmd)?\s+run\s+[a-z:-]+/i)?.[0];
}

/** Backticked file paths and directories in prose; globs are not paths. */
export function referencedPaths(markdown) {
  return [...markdown.matchAll(/`([^`\n]+)`/g)]
    .map((match) => match[1].trim())
    .filter(
      (token) =>
        !token.includes("*") &&
        ((token.endsWith("/") && token.includes("/")) ||
          (token.includes("/") && /\.(md|mjs|ts|tsx|js|jsx|css|json)$/.test(token))),
    );
}

/* ------------------------------------------------------------------ *
 * Fixtures: the predicates themselves are tested.
 * ------------------------------------------------------------------ */

const FIXTURES = [
  ["packageOf scoped", packageOf("@radix-ui/react-switch/foo") === "@radix-ui/react-switch"],
  ["packageOf bare", packageOf("motion/react") === "motion"],
  [
    "icon package detected",
    isIconPackage("@phosphor-icons/react") && isIconPackage("lucide-react"),
  ],
  ["non-icon package ignored", !isIconPackage("@json-render/react")],
  ["raw svg detected", usesRawSvg('<svg viewBox="0 0 24 24"><path /></svg>')],
  ["phosphor icon not raw svg", !usesRawSvg("<ChartBar aria-hidden />")],
  [
    "count claim caught",
    componentCountClaim("a vocabulary of six components") === "six components",
  ],
  [
    "count claim caught with digits",
    componentCountClaim("the 8 components stream") === "8 components",
  ],
  ["unrelated number ignored", componentCountClaim("8 cards per row") === undefined],
  ["npm run caught", wrongPackageManager("then npm run check") === "npm run check"],
  ["pnpm not caught", wrongPackageManager("then pnpm run check") === undefined],
  [
    "referenced script path caught",
    referencedPaths("see `scripts/check-all.mjs` now").join() === "scripts/check-all.mjs",
  ],
  [
    "referenced directory caught",
    referencedPaths("read `node_modules/next/dist/docs/` first").join() ===
      "node_modules/next/dist/docs/",
  ],
  ["bare command ignored", referencedPaths("run `pnpm check`").length === 0],
  ["glob ignored", referencedPaths("every `src/**/*.ts` file").length === 0],
];

/* ------------------------------------------------------------------ *
 * Repo readers.
 * ------------------------------------------------------------------ */

function filesUnder(dir) {
  const out = [];
  for (const entry of readdirSync(join(ROOT, dir))) {
    const path = join(dir, entry);
    const stat = statSync(join(ROOT, path));
    if (stat.isDirectory()) out.push(...filesUnder(path));
    else if (/\.(ts|tsx|mts|cts|js|jsx|mjs)$/.test(entry)) out.push(path);
  }
  return out;
}

function importSpecifiers(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
  const out = [];
  for (const match of code.matchAll(
    /(?:^|\n)[ \t]*(?:import|export)\b[^;]*?from\s*["']([^"']+)["']/g,
  )) {
    out.push(match[1]);
  }
  for (const match of code.matchAll(/(?:^|\n)[ \t]*import\s*["']([^"']+)["']/g)) out.push(match[1]);
  for (const match of code.matchAll(/\b(?:import|require)\s*\(\s*["']([^"']+)["']/g))
    out.push(match[1]);
  return out;
}

/** Keys of a `components: { ... }` block, by brace depth, no parser needed. */
export function componentKeys(source) {
  const start = source.indexOf("components: {");
  if (start === -1) return [];
  const body = source.slice(start + "components: {".length);
  const keys = [];
  let depth = 1;
  let atKey = true;
  for (let i = 0; i < body.length && depth > 0; i += 1) {
    const char = body[i];
    if (char === "{") depth += 1;
    else if (char === "}") depth -= 1;
    else if (depth === 1 && atKey && /[A-Za-z]/.test(char)) {
      const match = body.slice(i).match(/^([A-Za-z][A-Za-z0-9]*)\s*:/);
      if (match) {
        keys.push(match[1]);
        i += match[0].length - 1;
        atKey = false;
      }
    } else if (depth === 1 && char === ",") atKey = true;
  }
  return keys;
}

/** The zod block for one catalog component. */
function componentBlock(source, name) {
  const re = new RegExp(`\\n\\s*${name}:\\s*\{`);
  const match = re.exec(source);
  if (!match) return null;
  const start = match.index + 1;
  const next = source.slice(start + 1).search(/\n\s*[A-Za-z][A-Za-z0-9]*:\s*\{/);
  return next === -1 ? source.slice(start) : source.slice(start, start + 1 + next);
}

/** Collect component keys from the modular catalog files (src/lib/catalog/*.ts). */
function catalogComponentKeys() {
  const dir = join(ROOT, "src/lib/catalog");
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));
  const keys = [];
  for (const file of files) {
    const src = readFileSync(join(dir, file), "utf8");
    // Find each `xxxComponents = { ... }` (or sharedActions) object and pull top-level keys.
    for (const m of src.matchAll(/\w+Components\s*=\s*\{/g)) {
      const start = m.index + m[0].length;
      let depth = 1;
      let i = start;
      let atKey = true;
      while (i < src.length && depth > 0) {
        const ch = src[i];
        if (ch === "{") depth += 1;
        else if (ch === "}") {
          depth -= 1;
          if (depth === 0) break;
        } else if (depth === 1 && atKey && /[A-Za-z]/.test(ch)) {
          const mm = src.slice(i).match(/^([A-Za-z][A-Za-z0-9]*)\s*:/);
          if (mm) {
            keys.push(mm[1]);
            i += mm[0].length - 1;
            atKey = false;
          }
        } else if (depth === 1 && ch === ",") {
          atKey = true;
        }
        i += 1;
      }
    }
  }
  return [...new Set(keys)];
}

/* ------------------------------------------------------------------ *
 * The check.
 * ------------------------------------------------------------------ */

export async function run() {
  const problems = [];
  let cases = 0;

  for (const [name, ok] of FIXTURES) {
    cases += 1;
    if (!ok) problems.push(`fixture failed: ${name}`);
  }

  // 1. One owner per control. No second component system, one icon set.
  const uiCatalogSource =
    readdirSync(join(ROOT, "src/lib/catalog"))
      .filter((f) => f.endsWith(".ts"))
      .map((f) => readFileSync(join(ROOT, "src/lib/catalog", f), "utf8"))
      .join("\n") +
    "\n" +
    readFileSync(join(ROOT, "src/lib/catalog.ts"), "utf8");
  const registrySource = readFileSync(join(ROOT, "src/components/registry.tsx"), "utf8");

  for (const path of filesUnder("src")) {
    const source = readFileSync(join(ROOT, path), "utf8");
    for (const specifier of importSpecifiers(source)) {
      const name = packageOf(specifier);
      if (specifier.startsWith(".") || specifier.startsWith("@/") || specifier.startsWith("node:"))
        continue;
      cases += 1;
      if (BANNED_COMPONENT_SYSTEMS.has(name)) {
        problems.push(`${path} imports the second component system "${name}"`);
      } else if (isIconPackage(name) && name !== "@phosphor-icons/react") {
        problems.push(
          `${path} imports icons from "${name}"; the icon set is @phosphor-icons/react`,
        );
      } else if (!ALLOWED_PACKAGES.has(name)) {
        problems.push(`${path} imports "${name}", which is not in the component-source allowlist`);
      }
    }
    if (usesRawSvg(source)) {
      cases += 1;
      const normalized = path.replaceAll("\\", "/");
      if (!RAW_SVG_ALLOWED.has(normalized)) {
        problems.push(`${path} draws a raw <svg>; use @phosphor-icons/react for icons`);
      }
    }
  }

  // 2. The shadcn layer reads this project's tokens, not shadcn's default theme.
  const globals = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");
  cases += 1;
  if (/@import\s+["'](?:shadcn|tw-animate-css|@radix-ui\/colors)/.test(globals)) {
    problems.push(
      "src/app/globals.css imports shadcn's default theme instead of this project's tokens",
    );
  }
  cases += 1;
  const componentsJson = JSON.parse(readFileSync(join(ROOT, "components.json"), "utf8"));
  if (componentsJson.iconLibrary !== "phosphor") {
    problems.push(`components.json iconLibrary is "${componentsJson.iconLibrary}", not "phosphor"`);
  }

  // 3. A card exists in the catalog and the registry, or in neither.
  const catalogKeys = catalogComponentKeys();
  const registryKeys = componentKeys(registrySource);
  cases += 1;
  if (!catalogKeys.length || !registryKeys.length) problems.push("could not read the card lists");
  for (const key of catalogKeys) {
    cases += 1;
    if (!registryKeys.includes(key)) problems.push(`catalog has ${key} but registry.tsx does not`);
  }
  for (const key of registryKeys) {
    cases += 1;
    if (!catalogKeys.includes(key))
      problems.push(`registry.tsx has ${key} but the catalog does not`);
  }

  // 4. The catch is a required prop on every priced card, not an optional one.
  for (const name of [
    "MedicalAidCard",
    "InsuranceCard",
    "PersonalLoanCard",
    "CreditCardLimitCard",
    "CreditCardPayoffCard",
    "HomeLoanCard",
    "AnnualCostCard",
    "ActionButton",
  ]) {
    cases += 1;
    const block = componentBlock(uiCatalogSource, name);
    const field = block?.match(/finePrintCatch:\s*[^\n]+/)?.[0];
    if (!field || field.includes(".optional()") || !field.includes("z.string()")) {
      problems.push(
        `${name}.finePrintCatch must be a required z.string(), so the catch cannot be omitted`,
      );
    }
  }

  // 5. Root instructions may not copy a count that the catalog owns.
  const agents = readFileSync(join(ROOT, "AGENTS.md"), "utf8");
  cases += 1;
  const claim = componentCountClaim(agents);
  if (claim)
    problems.push(
      `AGENTS.md says "${claim}"; the catalog has ${catalogKeys.length}. Delete the count.`,
    );

  // 6. The blocks next dev regenerates must be committed, or every run dirties the tree.
  for (const marker of [
    "<!-- BEGIN:nextjs-agent-rules -->",
    "<!-- BEGIN:nextjs-agent-upgrade -->",
  ]) {
    cases += 1;
    if (!agents.includes(marker))
      problems.push(`AGENTS.md is missing ${marker}; next dev will re-add it as a diff`);
  }

  // 7. Docs name the package manager the repo actually pins.
  const listMarkdownFallback = (dir = ROOT, prefix = "") => {
    const out = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (
        entry.name === "node_modules" ||
        entry.name === ".next" ||
        entry.name === ".git" ||
        entry.name === ".aistudio" ||
        entry.name === ".data" ||
        entry.name === "test-results" ||
        entry.name === ".e2e" ||
        entry.name === "out" ||
        entry.name === "build"
      ) {
        continue;
      }
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) out.push(...listMarkdownFallback(join(dir, entry.name), rel));
      else if (entry.name.endsWith(".md")) out.push(rel);
    }
    return out;
  };
  let trackedDocs;
  try {
    trackedDocs = execFileSync("git", ["ls-files", "-z", "--", "*.md"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\0")
      .filter(Boolean);
  } catch {
    trackedDocs = listMarkdownFallback();
  }
  for (const path of trackedDocs) {
    if (path.startsWith("design/")) continue; // historical briefs, kept verbatim
    cases += 1;
    const command = wrongPackageManager(readFileSync(join(ROOT, path), "utf8"));
    if (command) problems.push(`${path} says "${command}"; this repo pins pnpm`);
  }

  // 8. A path AGENTS.md names in backticks must exist, or the instruction is a dead end.
  for (const path of referencedPaths(agents)) {
    cases += 1;
    if (!existsSync(join(ROOT, path)))
      problems.push(`AGENTS.md references "${path}", which does not exist in this repo`);
  }

  console.log("agent text check");
  const unique = [...new Set(problems)];
  for (const problem of unique) console.log(`  FAIL  ${problem}`);
  console.log(`\n${cases - unique.length}/${cases} rules pass`);

  return { failed: unique.length, total: cases };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
