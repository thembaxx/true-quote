// Turns an ops-audit JSON report into issue plumbing for the scheduler:
// writes the issue body file and, with --github-output, appends
// `actionable`, `title` and `label` lines the workflow branches on.
// Run by .github/workflows/ops-audit.yml after `pnpm ops:audit --json`;
// harmless to run by hand against any saved report:
//
//   node scripts/ops-audit-notify.mjs --report ops-report.json
//
// Read-only: it reads the report the audit already printed and writes
// only the body/output files named on the command line. Exit 2 on a bad
// argument or a report that does not look like an ops audit report.

import "./lib/alias-hooks.mjs";
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const { buildOpsIssue } = await import("../src/lib/ops-audit.ts");

function parseArgs(argv) {
  const args = { report: "ops-report.json", bodyFile: "ops-issue-body.md", githubOutput: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const eq = arg.indexOf("=");
      if (eq !== -1) return arg.slice(eq + 1);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) throw new Error(`"${arg}" needs a value`);
      i += 1;
      return next;
    };
    if (arg === "--report" || arg.startsWith("--report=")) args.report = value();
    else if (arg === "--body-file" || arg.startsWith("--body-file=")) args.bodyFile = value();
    else if (arg === "--github-output" || arg.startsWith("--github-output="))
      args.githubOutput = value();
    else throw new Error(`unknown argument "${arg}"`);
  }
  return args;
}

export function run(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  let report;
  try {
    report = JSON.parse(readFileSync(args.report, "utf8"));
  } catch (error) {
    throw new Error(`cannot read report "${args.report}": ${error.message}`);
  }
  if (
    !report ||
    typeof report.now !== "string" ||
    !Array.isArray(report.findings) ||
    !report.rates ||
    !report.journal
  ) {
    throw new Error(`"${args.report}" is not an ops audit report (no now/findings/rates/journal)`);
  }
  const issue = buildOpsIssue(report);
  writeFileSync(args.bodyFile, `${issue.body}\n`, "utf8");
  const lines = [`actionable=${issue.actionable}`, `title=${issue.title}`, `label=${issue.label}`];
  if (args.githubOutput) appendFileSync(args.githubOutput, `${lines.join("\n")}\n`, "utf8");
  console.log(
    `ops-audit-notify: actionable=${issue.actionable} findings=${report.findings.length} body=${args.bodyFile}`,
  );
  return { failed: 0, total: report.findings.length, issue };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  try {
    run();
  } catch (error) {
    console.error(`ops-audit-notify: ${error.message}`);
    process.exit(2);
  }
}
