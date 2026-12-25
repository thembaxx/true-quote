// No credential-shaped strings in tracked files. Tear replay tokens are
// opaque base64-ish blobs that secret scanners flag as leaked credentials
// (and that can, in principle, encode action payloads), so shrunk tear
// failures are committed as expanded static steps under
// tests/tear-regressions instead, never as tokens. The other patterns are
// unmistakable credential shapes for the usual provider prefixes.
// Fixtures build their payloads by concatenation so this file does not
// itself contain a literal hit. Run with `pnpm check:secrets` (part of
// `pnpm check`).

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const PATTERNS = [
  ["tear replay token", /\btpbt[12]_[A-Za-z0-9_-]{8,}\b/g],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ["API key (sk-)", /\bsk-[A-Za-z0-9_-]{20,}\b/g],
  ["GitHub token", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g],
  ["GitHub token (github_pat_)", /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g],
  ["AWS access key id", /\bAKIA[0-9A-Z]{16}\b/g],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{20,}\b/g],
];

/** Labels of every credential shape present in `text`. */
export function findSecrets(text) {
  const labels = [];
  for (const [label, pattern] of PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) labels.push(label);
  }
  return labels;
}

/* Fixtures: the detector itself is tested, with payloads split so the
 * fixture lines are not literal hits. */
const FIXTURES = [
  [
    "tear token detected",
    findSecrets("replay " + "tpbt1_" + "A".repeat(48)).includes("tear replay token"),
  ],
  [
    "private key detected",
    findSecrets("-----BEGIN " + "RSA PRIVATE KEY-----").includes("private key"),
  ],
  ["sk- key detected", findSecrets("sk-" + "a".repeat(24)).includes("API key (sk-)")],
  ["clean text passes", findSecrets("seed 15489, sha512-abc=, ordinary code").length === 0],
  ["bare prefix passes", findSecrets("tpbt1_ short").length === 0],
];

export async function run() {
  const problems = [];
  let cases = 0;

  for (const [name, ok] of FIXTURES) {
    cases += 1;
    if (!ok) problems.push(`fixture failed: ${name}`);
  }

  const listFilesFallback = (dir = ROOT, prefix = "") => {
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
        entry.name === "build" ||
        entry.name === ".tear-failures"
      ) {
        continue;
      }
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) out.push(...listFilesFallback(join(dir, entry.name), rel));
      else out.push(rel);
    }
    return out;
  };
  let files;
  try {
    files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\0")
      .filter(Boolean);
  } catch {
    files = listFilesFallback();
  }

  for (const relative of files) {
    cases += 1;
    let text;
    try {
      text = readFileSync(join(ROOT, relative), "utf8");
    } catch {
      continue; // deleted between listing and reading; not a leak
    }
    if (text.includes("\0")) continue; // binary
    text.split("\n").forEach((line, index) => {
      for (const label of findSecrets(line)) {
        problems.push(`${relative}:${index + 1}: ${label} in tracked text`);
      }
    });
  }

  console.log("secret check");
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  console.log(`\n${cases - problems.length}/${cases} secret rules hold`);
  return { failed: problems.length, total: cases };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
