// Renders a saved ops-audit JSON report as one static HTML page for the
// weekly artifact: findings by severity, the rate-table drafts and the
// journal signals at a glance, so the trend is readable without opening
// the issue or grepping turn ids. Run by .github/workflows/ops-audit.yml
// after `pnpm ops:audit --json`, and by hand on any saved report:
//
//   node scripts/ops-audit-html.mjs --report ops-report.json --out ops-report.html
//
// Read-only: it reads the report and writes only the file named on the
// command line. Ids and counts only, never turn content. Exit 2 on a bad
// argument or a report that does not look like an ops audit report.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const pct = (value) =>
  value === null || value === undefined ? "n/a" : `${Math.round(value * 100)}%`;

function parseArgs(argv) {
  const args = { report: "ops-report.json", out: "ops-report.html" };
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
    else if (arg === "--out" || arg.startsWith("--out=")) args.out = value();
    else throw new Error(`unknown argument "${arg}"`);
  }
  return args;
}

function findingRows(findings) {
  if (findings.length === 0) return '<p class="empty">No findings.</p>';
  const rows = findings
    .map(
      (finding) => `<tr class="sev-${escape(finding.severity)}">
  <td>${escape(finding.severity)}</td>
  <td><code>${escape(finding.code)}</code></td>
  <td>${escape(finding.message)}</td>
  <td>${finding.subject ? `<code>${escape(finding.subject)}</code>` : ""}</td>
</tr>`,
    )
    .join("\n");
  return `<table>
<thead><tr><th>Severity</th><th>Code</th><th>Message</th><th>Subject</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}

function draftRows(drafts) {
  if (drafts.length === 0) return '<p class="empty">No rate table needs a refresh draft.</p>';
  const rows = drafts
    .map(
      (draft) => `<tr>
  <td>${escape(draft.label)}</td>
  <td>${escape(draft.kind)}</td>
  <td>${escape(draft.status)}</td>
  <td>${escape(draft.effectiveFrom ?? draft.staleFrom ?? "")}</td>
  <td>${escape(draft.daysUntilStale ?? "")}</td>
  <td>${draft.checklist.length} step(s)</td>
</tr>`,
    )
    .join("\n");
  return `<table>
<thead><tr><th>Dataset</th><th>Kind</th><th>Status</th><th>Effective</th><th>Days to stale</th><th>Checklist</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}

export function render(report) {
  const rolling = report.journal.rolling;
  const signals = report.journal.signals;
  const status = report.exitCode === 1 ? "breach" : report.warnings > 0 ? "warnings" : "clear";
  return `<!doctype html>
<html lang="en-ZA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ops audit ${escape(report.now)}</title>
<style>
:root { color-scheme: light dark; --ink: #171918; --muted: #42473f; --line: #dfdfd9; --bg: #f8f8f5; --card: #fff; --breach: #9c0f36; --warning: #77370e; --info: #42473f; }
@media (prefers-color-scheme: dark) { :root { --ink: #f2f2f0; --muted: #b9bdb6; --line: #2b2b2b; --bg: #111314; --card: #1a1c1d; } }
body { margin: 0; padding: 24px; background: var(--bg); color: var(--ink); font: 15px/1.5 system-ui, sans-serif; }
h1 { font-size: 22px; margin: 0 0 4px; }
h2 { font-size: 16px; margin: 28px 0 8px; }
.sub { color: var(--muted); margin: 0 0 20px; }
.pill { display: inline-block; padding: 1px 10px; border-radius: 999px; border: 1px solid currentColor; font-weight: 600; }
.pill.breach { color: var(--breach); } .pill.warnings { color: var(--warning); } .pill.clear { color: var(--muted); }
.counts { display: flex; gap: 20px; flex-wrap: wrap; margin: 16px 0; }
.count b { display: block; font-size: 22px; font-variant-numeric: tabular-nums; }
.count span { color: var(--muted); font-size: 13px; }
table { width: 100%; border-collapse: collapse; background: var(--card); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
tr:last-child td { border-bottom: 0; }
tr.sev-breach td:first-child { color: var(--breach); font-weight: 700; }
tr.sev-warning td:first-child { color: var(--warning); font-weight: 700; }
code { font: 12.5px/1.4 ui-monospace, monospace; overflow-wrap: anywhere; }
.empty { color: var(--muted); }
</style>
</head>
<body>
<h1>Ops audit</h1>
<p class="sub">${escape(report.now)} · <span class="pill ${status}">${status}</span></p>
<div class="counts">
  <div class="count"><b>${report.breaches}</b><span>breaches</span></div>
  <div class="count"><b>${report.warnings}</b><span>warnings</span></div>
  <div class="count"><b>${report.findings.length}</b><span>findings</span></div>
</div>

<h2>Rate tables</h2>
<div class="counts">
  <div class="count"><b>${report.rates.stale}</b><span>stale</span></div>
  <div class="count"><b>${report.rates.dueSoon}</b><span>due soon</span></div>
  <div class="count"><b>${report.rates.current}</b><span>current</span></div>
  <div class="count"><b>${report.rates.total}</b><span>listed</span></div>
</div>
${draftRows(report.rates.drafts)}

<h2>Journal</h2>
<div class="counts">
  <div class="count"><b>${report.journal.turns}</b><span>turns</span></div>
  <div class="count"><b>${report.journal.unverifiedTurns}</b><span>unverified</span></div>
  <div class="count"><b>${report.journal.abortedTurns}</b><span>aborted</span></div>
  <div class="count"><b>${pct(signals.revertRate)}</b><span>revert rate</span></div>
  <div class="count"><b>${pct(rolling.rate)}</b><span>rolling (${rolling.windowTurns} turns)</span></div>
  <div class="count"><b>${signals.locks}</b><span>locks</span></div>
  <div class="count"><b>${signals.locksFromUnverifiedTurns}</b><span>locks from unverified</span></div>
</div>

<h2>Findings</h2>
${findingRows(report.findings)}
</body>
</html>
`;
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
  writeFileSync(args.out, render(report), "utf8");
  console.log(`ops-audit-html: ${report.findings.length} finding(s) written to ${args.out}`);
  return { failed: 0, total: report.findings.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  try {
    run();
  } catch (error) {
    console.error(`ops-audit-html: ${error.message}`);
    process.exit(2);
  }
}
