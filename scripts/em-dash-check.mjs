// User-facing copy carries no em-dashes (plans/018, after the Gemini
// frontend design skill): periods and colons do the joining instead. This
// scans the surfaces a reader sees — app pages, components, dataset copy,
// the PDF schedule and the deterministic caveats — and flags the character
// on any line that is not a comment. Code comments are exempt: they are
// notes to maintainers, not copy. Run with `pnpm check:emdash` (part of
// `pnpm check`).

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const DIRS = ["src/app", "src/components", "src/lib/data"];
const FILES = ["src/lib/quote-pdf.ts", "src/lib/deterministic-spec.ts"];

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (/\.tsx?$/.test(entry)) yield path;
  }
}

function isCommentLine(line) {
  const trimmed = line.trim();
  if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return true;
  const dash = line.indexOf("—");
  const commentStart = line.indexOf("/*");
  return commentStart !== -1 && commentStart < dash;
}

/** Lines exempt as comments, including continuations of block comments. */
function commentLines(lines) {
  const exempt = new Set();
  let inBlock = false;
  lines.forEach((line, index) => {
    if (inBlock) {
      exempt.add(index);
      if (line.includes("*/")) inBlock = false;
      return;
    }
    if (isCommentLine(line)) exempt.add(index);
    const start = line.indexOf("/*");
    if (start !== -1 && !line.slice(start).includes("*/")) {
      exempt.add(index);
      inBlock = true;
    }
  });
  return exempt;
}

export async function run() {
  const problems = [];
  let cases = 0;
  const files = [
    ...DIRS.flatMap((dir) => [...walk(join(ROOT, dir))]),
    ...FILES.map((file) => join(ROOT, file)),
  ];

  for (const file of files) {
    cases += 1;
    const lines = readFileSync(file, "utf8").split("\n");
    const exempt = commentLines(lines);
    lines.forEach((line, index) => {
      if (!line.includes("—") || exempt.has(index)) return;
      const relative = file.slice(ROOT.length).replace(/\\/g, "/");
      problems.push(`${relative}:${index + 1}: em-dash in user-facing copy`);
    });
  }

  console.log("em-dash check");
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  console.log(`\n${cases - problems.length}/${cases} files clean`);
  return { failed: problems.length, total: cases };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
