// Reproduces the agent-text ablation: three worktrees at the same commit that differ
// only in the text an agent sees, N replicates each, transcripts written as JSONL.
// Needs the `opencode` CLI on PATH. Not part of `pnpm check` (it spends model calls).
//
//   node scripts/agent-text-ablation.mjs --task task.md --dir ../tq-eval --reps 3
//   node scripts/agent-text-eval.mjs ../tq-eval/out
//
// Conditions:
//   A  the committed instructions and skills, untouched
//   B  the product/domain sections of AGENTS.md only; skills and design briefs removed
//   C  a minimal AGENTS.md; skills and design briefs removed

import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1]);
const dir = resolve(args.get("--dir") ?? "../tq-eval");
const taskFile = args.get("--task");
const reps = Number(args.get("--reps") ?? 3);
if (!taskFile) {
  console.error(
    "usage: node scripts/agent-text-ablation.mjs --task <file.md> [--dir <dir>] [--reps N]",
  );
  process.exit(2);
}
const repo = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const task = readFileSync(taskFile, "utf8").replace(/\r?\n/g, " ");

const MINIMAL = `Work in this repository. It is a Next.js and TypeScript app for comparing South African
medical aid, insurance and credit. Read the code before you answer. Do not modify files.
`;

const git = (...argv) => execFileSync("git", ["-C", repo, ...argv], { encoding: "utf8" });

function conditionAgents(condition) {
  if (condition === "A") return null;
  if (condition === "C") return MINIMAL;
  const head = git("show", "HEAD:AGENTS.md");
  const start = head.indexOf("## What this is");
  if (start === -1)
    throw new Error(
      "HEAD:AGENTS.md has no '## What this is' section; update conditionAgents to the current heading",
    );
  return head.slice(start);
}

function prepare(condition) {
  const worktree = join(dir, condition);
  if (existsSync(worktree)) {
    try {
      git("worktree", "remove", "--force", worktree);
    } catch {
      rmSync(worktree, { recursive: true, force: true });
    }
  }
  rmSync(worktree, { recursive: true, force: true });
  git("worktree", "add", "--detach", worktree, "HEAD");
  const agents = conditionAgents(condition);
  if (agents) writeFileSync(join(worktree, "AGENTS.md"), agents);
  if (condition !== "A") {
    for (const path of [
      ".agent",
      ".agents",
      ".claude",
      ".codex",
      ".github/skills",
      "skills-lock.json",
    ]) {
      rmSync(join(worktree, path), { recursive: true, force: true });
    }
  }
  if (condition === "C") rmSync(join(worktree, "design"), { recursive: true, force: true });
  return worktree;
}

function runOnce(worktree, out) {
  return new Promise((done) => {
    const child = spawn("opencode", ["run", "--standalone", "--auto", "--format", "json", task], {
      cwd: worktree,
      stdio: ["ignore", "pipe", "pipe"],
      shell: process.platform === "win32",
    });
    const lines = createInterface({ input: child.stdout });
    const sink = [];
    lines.on("line", (line) => sink.push(line));
    child.stderr.on("data", () => {});
    child.on("close", () => {
      writeFileSync(out, sink.join("\n"));
      done();
    });
  });
}

mkdirSync(join(dir, "out"), { recursive: true });
for (const condition of ["A", "B", "C"]) {
  const worktree = prepare(condition);
  const runs = [];
  for (let rep = 1; rep <= reps; rep += 1)
    runs.push(runOnce(worktree, join(dir, "out", `${condition}${rep}.jsonl`)));
  await Promise.all(runs);
  console.log(`condition ${condition} done`);
}
