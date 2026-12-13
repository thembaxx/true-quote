// PDF extraction prototype (plan 037, item 8; plan 013 manual pipeline is
// the shipped truth). This script only proposes candidates: it extracts
// text with pdftotext, finds known medical plan names near Rand amounts,
// and emits candidate JSON for a person to verify. Extraction proposes,
// person disposes.
//
// Hard rules, by construction:
// - It never writes anything under src/lib/data/ (it writes nowhere except
//   an explicit --out path, and it refuses an --out inside src/).
// - It never invents sourceUrl, rateCardVersion or effectiveFrom. The
//   candidate JSON carries only plan id, scheme, plan name as listed in
//   src/lib/data/medical-schemes.ts, mention count, pages, nearby amounts
//   found in the PDF text, and the source PDF path given on the command
//   line. Provenance facts are for the human verifier to fill from the
//   document itself, per plan 013.
// - Only jspdf (generation) is a dependency; there is no PDF parser in the
//   repo. Text extraction is delegated to the operator host's pdftotext
//   (poppler), invoked read-only with stdout capture.
//
// Usage:
//   node scripts/pdf-extract.mjs --pdf <path> [--out <path>]
//
// Exit codes: 0 candidates emitted; 2 usage, missing PDF, pdftotext not
// found on PATH, or no text layer in the PDF.

import "./lib/alias-hooks.mjs";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC_DIR = join(ROOT, "src");

const { MEDICAL_PLANS } = await import("../src/lib/data/medical-schemes.ts");

const USAGE = "usage: node scripts/pdf-extract.mjs --pdf <path> [--out <path>]";

function parseArgs(argv) {
  const args = { pdf: null, out: null, errors: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--pdf" || arg === "--out") {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        args.errors.push(`${arg} needs a value`);
      } else {
        i += 1;
        if (arg === "--pdf") args.pdf = value;
        else args.out = value;
      }
    } else if (arg.startsWith("--pdf=")) {
      args.pdf = arg.slice("--pdf=".length);
    } else if (arg.startsWith("--out=")) {
      args.out = arg.slice("--out=".length);
    } else {
      args.errors.push(`unknown argument: ${arg}`);
    }
  }
  return args;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Rand amounts as printed in SA scheme PDFs: R 2 189, R2,189, R2189, R 80.
const RAND_RE = /R\s?(\d{1,3}(?:[ ,]\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)/g;
const WINDOW_BEFORE = 200;
const WINDOW_AFTER = 600;
const MAX_AMOUNTS_PER_PLAN = 20;

function nearbyAmounts(text, index) {
  const start = Math.max(0, index - WINDOW_BEFORE);
  const end = Math.min(text.length, index + WINDOW_AFTER);
  const windowText = text.slice(start, end);
  const amounts = [];
  const seen = new Set();
  for (const match of windowText.matchAll(RAND_RE)) {
    const cleaned = match[1].replace(/[ ,]/g, "");
    const value = Number.parseFloat(cleaned);
    if (Number.isFinite(value) && !seen.has(value)) {
      seen.add(value);
      amounts.push(value);
      if (amounts.length >= MAX_AMOUNTS_PER_PLAN) break;
    }
  }
  return amounts;
}

function pageOf(text, index) {
  // pdftotext -layout separates pages with a form feed character.
  let page = 1;
  for (let i = 0; i < index; i += 1) {
    if (text[i] === "\f") page += 1;
  }
  return page;
}

const args = parseArgs(process.argv.slice(2));

if (args.errors.length > 0 || args.pdf === null) {
  console.log(USAGE);
  for (const error of args.errors) console.log(`error: ${error}`);
  if (args.pdf === null && args.errors.length === 0) {
    console.log("error: --pdf is required");
  }
  process.exit(2);
}

if (!existsSync(args.pdf) || !statSync(args.pdf).isFile()) {
  console.log(USAGE);
  console.log(`error: pdf not found: ${args.pdf}`);
  process.exit(2);
}

if (args.out !== null) {
  const outResolved = resolve(args.out);
  if (
    outResolved === SRC_DIR ||
    outResolved.startsWith(`${SRC_DIR}/`) ||
    outResolved.startsWith(`${SRC_DIR}\\`)
  ) {
    console.log(USAGE);
    console.log(
      "error: --out must not be inside src/; extraction proposes candidates only and never writes src/lib/data/*",
    );
    process.exit(2);
  }
}

// Presence check: pdftotext -v prints a version and exits non-zero on some
// builds, so presence is "spawned without ENOENT", not exit status 0.
const probe = spawnSync("pdftotext", ["-v"], { encoding: "utf8" });
if (probe.error) {
  console.log("pdftotext not found; install poppler or run on operator host");
  process.exit(2);
}

const extracted = spawnSync("pdftotext", ["-layout", args.pdf, "-"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (extracted.error) {
  console.log("pdftotext not found; install poppler or run on operator host");
  process.exit(2);
}
if (extracted.status !== 0) {
  console.log(USAGE);
  console.log(
    `error: pdftotext failed with status ${extracted.status}: ${(extracted.stderr || "").trim()}`,
  );
  process.exit(2);
}

const text = extracted.stdout || "";
if (text.trim().length === 0) {
  console.log("no text layer");
  console.log(
    "error: pdftotext returned no text; the PDF is scanned images or empty, so extraction cannot propose candidates from it",
  );
  process.exit(2);
}

const candidates = [];
for (const plan of MEDICAL_PLANS) {
  const needles = [`${plan.scheme} ${plan.plan}`, plan.plan, plan.scheme].filter(
    (value, index, all) => all.indexOf(value) === index,
  );
  // Longest needle first (scheme + plan before plan alone, before scheme
  // alone), and overlapping matches merged, so one textual mention counts
  // once even though several needles can match inside it.
  const ranges = [];
  for (const needle of needles) {
    const re = new RegExp(escapeRegExp(needle), "gi");
    for (const match of text.matchAll(re)) {
      ranges.push({ start: match.index, end: match.index + match[0].length });
    }
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const mentionIndexes = new Set();
  let coveredUntil = -1;
  for (const range of ranges) {
    if (range.start >= coveredUntil) {
      mentionIndexes.add(range.start);
      coveredUntil = range.end;
    }
  }
  if (mentionIndexes.size === 0) continue;
  const amounts = new Set();
  const pages = new Set();
  for (const index of mentionIndexes) {
    pages.add(pageOf(text, index));
    for (const amount of nearbyAmounts(text, index)) amounts.add(amount);
  }
  candidates.push({
    planId: plan.id,
    scheme: plan.scheme,
    plan: plan.plan,
    mentions: mentionIndexes.size,
    pages: [...pages].sort((a, b) => a - b),
    amounts: [...amounts].slice(0, MAX_AMOUNTS_PER_PLAN),
    sourcePdf: args.pdf,
  });
}

const output = {
  note: "CANDIDATES ONLY - extraction proposes, person disposes. Verify every amount and all provenance facts (source document, version, effective date) against the PDF by hand before any data row is written. This file carries no sourceUrl, rateCardVersion or effectiveFrom.",
  sourcePdf: args.pdf,
  candidateCount: candidates.length,
  candidates,
};

const json = `${JSON.stringify(output, null, 2)}\n`;
if (args.out !== null) {
  mkdirSync(dirname(resolve(args.out)), { recursive: true });
  writeFileSync(args.out, json, "utf8");
  console.log(`wrote ${candidates.length} plan candidates from ${args.pdf} to ${args.out}`);
} else {
  process.stdout.write(json);
}
process.exit(0);
