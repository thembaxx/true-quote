// The PDF schedule must carry the same figures and terms as the quote sheet.
// Run with `pnpm check:pdf`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";

const { buildQuoteScheduleDoc, scheduleFileName } = await import("../src/lib/quote-pdf.ts");

/** Pulls the text back out of the Flate-compressed PDF streams. */
function pdfText(buffer) {
  const raw = buffer.toString("latin1");
  const chunks = [];
  let index = 0;

  while (true) {
    const start = raw.indexOf("stream", index);
    if (start === -1) break;
    const end = raw.indexOf("endstream", start);
    if (end === -1) break;

    let bodyStart = start + 6;
    if (raw[bodyStart] === "\r") bodyStart += 1;
    if (raw[bodyStart] === "\n") bodyStart += 1;

    const body = buffer.subarray(bodyStart, end);
    try {
      chunks.push(inflateSync(body).toString("latin1"));
    } catch {
      chunks.push(body.toString("latin1"));
    }
    index = end + 9;
  }

  const content = chunks.join("\n");
  const strings = [];
  for (const match of content.matchAll(/\((?:\\.|[^()\\])*\)\s*Tj/g)) {
    strings.push(
      match[0]
        .replace(/\)\s*Tj$/, "")
        .slice(1)
        .replace(/\\([()\\])/g, "$1"),
    );
  }
  return strings.join("\n");
}

const MEDICAL = {
  quote: {
    productId: "medihelp-medmove",
    category: "medical",
    provider: "Medihelp",
    name: "MedMove",
    monthlyZar: 2730,
    decisionId: "0b07c648e6c04dec9152879edacb1d55",
    finePrintCatch:
      "No day-to-day benefit: GP and specialist visits are paid in full by you, day-clinic cover pays 70% of the scheme rate.",
    inputs: { children: 2, maxMonthlyBudgetZar: 3500 },
    riskLabel: "Expected out-of-pocket, year",
    riskZar: 10700,
  },
};

const CREDIT = {
  quote: {
    productId: "nedbank-personal-loan",
    category: "credit",
    provider: "Nedbank",
    name: "Personal Loan",
    monthlyZar: 1925.49,
    decisionId: "d72fab5e2bc04315b5c301a7ff111db6",
    finePrintCatch: "Credit life insurance is added to the monthly repayment and is optional.",
    inputs: { principalZar: 50000, termMonths: 36, monthlyBudgetZar: 3000 },
    riskLabel: "Cost of credit, over the term",
    riskZar: 20525.14,
  },
};

const CASES = [
  [
    "the medical schedule carries the premium, risk and material terms",
    async () => {
      const doc = await buildQuoteScheduleDoc(MEDICAL);
      const buffer = Buffer.from(doc.output("arraybuffer"));
      const text = pdfText(buffer);

      assert.equal(buffer.subarray(0, 4).toString(), "%PDF");
      assert.match(text, /MedMove/);
      assert.match(text, /R2 730\.00/);
      assert.match(text, /R32 760\.00/);
      assert.match(text, /R10 700\.00/);
      assert.match(text, /R43 460\.00/);
      assert.match(text, /No day-to-day benefit/);
      assert.match(text, /Expected out-of-pocket, year/);
      // The schedule is self-generated: it must not claim server checking,
      // and the bearer decision id must never be printed into it.
      assert.match(text, /Indicative comparison/);
      assert.doesNotMatch(text, /Checked by the decision endpoint/);
      assert.doesNotMatch(text, /0b07c648e6c04dec9152879edacb1d55/);
      assert.match(text, /medihelp-medmove/);
    },
  ],
  [
    "the credit schedule carries the cost of credit and the total repayable",
    async () => {
      const doc = await buildQuoteScheduleDoc(CREDIT);
      const text = pdfText(Buffer.from(doc.output("arraybuffer")));

      assert.match(text, /R20 525\.14/);
      assert.match(text, /R70 525\.14/);
      assert.match(text, /Cost of credit, over the term/);
      assert.match(text, /NCA affordability/);
      assert.match(text, /36 months/);
    },
  ],
  [
    "the filename is safe and names the product",
    () => {
      const name = scheduleFileName(MEDICAL.quote);
      assert.match(name, /^truequote-medical-medihelp-medmove-\d{4}-\d{2}-\d{2}\.pdf$/);
      assert.doesNotMatch(name, /[\\/:*?"<>|]/);
    },
  ],
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("pdf check");

  for (const [index, [name, check]] of CASES.entries()) {
    try {
      await check();
      console.log(`  pass  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
    } catch (error) {
      failed += 1;
      console.log(`  FAIL  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
      console.log(`        ${error.message}`);
    }
  }

  console.log(`\n${CASES.length - failed}/${CASES.length} schedule rules held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
