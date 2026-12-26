// Canary privacy sweep: a unique canary per sensitive field is driven
// through the real journal, then every persisted surface is searched for
// it — journal file, raw store bytes, share text, and PDF schedule. A hit
// names its field. The PDF deliberately renders labelled quote inputs
// (the member's own schedule); those fields are asserted present there and
// every unlabelled sensitive field asserted absent.
import { describe, it } from "vitest";

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

const DATA = await mkdtemp(join(tmpdir(), "truequote-canary-"));
process.env.DATA_DIR = DATA;

const { openRunJournal, streamFile } = await import("@/lib/runs");
const { dobRedactions, incomeRedactions } = await import("@/lib/redact");
const { searchMedical } = await import("@/lib/engine/medical");
const { buildShareText } = await import("@/lib/quote-text");
const { buildQuoteScheduleDoc } = await import("@/lib/quote-pdf");

// One distinct canary per sensitive journal key (runs.ts SENSITIVE_JOURNAL_KEYS).
const CANARIES = {
  dateOfBirth: "CANARYDOB967001",
  ageYears: 967002,
  childAges: [967003, 967004],
  creditableCoverYears: 967005,
  chronicMonthlyZar: 967006,
  monthlyIncomeZar: 967007,
  monthlyBudgetZar: 967008,
  maxMonthlyBudgetZar: 967009,
  balanceZar: 967010,
  monthlyPaymentZar: 967011,
  desiredLimitZar: 967012,
  principalZar: 967013,
  sumInsuredZar: 967014,
};
const canaryText = (value) => (Array.isArray(value) ? value.join(", ") : String(value));

// Fields the PDF schedule deliberately renders (INPUT_LABELS in quote-pdf.ts):
// present in the member's own schedule PDF, absent everywhere else.
const PDF_LABELLED = new Set([
  "ageYears",
  "monthlyBudgetZar",
  "maxMonthlyBudgetZar",
  "principalZar",
  "sumInsuredZar",
]);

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
  const strings = [];
  for (const match of chunks.join("\n").matchAll(/\((?:\\.|[^()\\])*\)\s*Tj/g)) {
    strings.push(
      match[0]
        .replace(/\)\s*Tj$/, "")
        .slice(1)
        .replace(/\\([()\\])/g, "$1"),
    );
  }
  return strings.join("\n");
}

const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

it("masks split dates and incomes across interleaved replay streams", async () => {
  const id = "split-canary";
  const journal = await openRunJournal(id, {
    redact: ["R4500", "R45000", "1990-05-12"],
    startRetention: false,
  });
  await journal.push({ type: "start", messageId: id });
  await journal.push({ type: "text-delta", id: "a", delta: "Income R4500" });
  for (const delta of "1990-05-12") {
    await journal.push({ type: "reasoning-delta", id: "b", delta });
  }
  await journal.push({ type: "text-delta", id: "a", delta: "0. Cost R45" });
  await journal.push({ type: "text-end", id: "a" });
  await journal.push({ type: "reasoning-end", id: "b" });
  await journal.end();
  const frames = readFileSync(streamFile(id), "utf8")
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)));
  const replay = (part) =>
    frames
      .filter((frame) => frame.id === part)
      .map((frame) => frame.delta)
      .join("");
  assert.equal(replay("a"), "Income [redacted]. Cost R45");
  assert.equal(replay("b"), "[redacted]");
});

it("masks deep inputs and escaped prose without corrupting numeric replay values", async () => {
  const id = "nested-canary";
  const journal = await openRunJournal(id, {
    redact: ["45000", 'secret"phrase'],
    startRetention: false,
  });
  let nested = { monthlyIncomeZar: 978123 };
  for (let i = 0; i < 15; i++) nested = { nested };
  await journal.push({ type: "start", messageId: id });
  await journal.push({
    type: "tool-output-available",
    toolCallId: "example",
    output: { nested, annualCostZar: 145000, note: '45000 secret"phrase' },
  });
  await journal.end();
  const raw = readFileSync(streamFile(id), "utf8");
  assert.ok(!raw.includes("978123"));
  const frame = raw.split("\n").find((line) => line.includes("annualCostZar"));
  const { output } = JSON.parse(frame.slice(6));
  assert.equal(output.annualCostZar, 145000);
  assert.equal(output.note, "[redacted] [redacted]");
});

async function surfaces() {
  const chatId = "canary-chat";
  const evidence = `Profile: date of birth ${CANARIES.dateOfBirth}, monthly income R${CANARIES.monthlyIncomeZar} (budget ceiling only)`;
  const journal = await openRunJournal(chatId, {
    redact: [...incomeRedactions(evidence), ...dobRedactions(evidence), "R967007"],
  });
  const { options } = searchMedical({ children: 1 });
  const toolOutput = {
    inputs: { children: 1, ...CANARIES },
    monthlyBudgetZar: CANARIES.monthlyBudgetZar,
    nested: { deep: { monthlyIncomeZar: CANARIES.monthlyIncomeZar } },
    options,
  };
  await journal.push({ type: "start", messageId: "turn-canary" });
  await journal.push({
    type: "tool-input-available",
    toolCallId: "c1",
    toolName: "searchMedicalPlans",
  });
  await journal.push({
    type: "tool-input-delta",
    toolCallId: "c1",
    toolName: "searchMedicalPlans",
    inputTextDelta: `{"monthlyIncomeZar": ${CANARIES.monthlyIncomeZar}}`,
  });
  await journal.push({
    type: "tool-output-available",
    toolCallId: "c1",
    output: toolOutput,
  });
  await journal.push({
    type: "data-spec",
    data: {
      type: "patch",
      patch: {
        op: "add",
        path: "/elements/note",
        value: {
          type: "CaveatsCard",
          props: { title: `Budget R${CANARIES.monthlyIncomeZar} noted`, items: [] },
        },
      },
    },
  });
  await journal.push({ type: "finish", finishReason: "stop" });
  const turn = await journal.end();
  assert.ok(turn, "journal recorded a turn");
  // Positive control: evidence was built from the raw chunks (rows priced),
  // so absence on disk is redaction, not an empty journal.
  assert.ok(turn.rows.length > 0, "turn priced rows from the raw tool output");

  const journalText = readFileSync(streamFile(chatId), "utf8");
  const dbBytes = [join(DATA, "truequote.db"), join(DATA, "truequote.db-wal")]
    .filter((p) => existsSync(p))
    .map((p) => readFileSync(p).toString("latin1"))
    .join("\n");

  const row = turn.rows[0];
  const quote = {
    productId: row.productId,
    category: "medical",
    provider: row.provider,
    name: row.name,
    monthlyZar: row.monthlyZar,
    decisionId: "canary-decision-id",
    finePrintCatch: row.finePrintCatch,
    inputs: { children: 1, ...CANARIES },
  };
  const shareText = buildShareText({ quote });
  const pdfDoc = await buildQuoteScheduleDoc({ quote });
  const pdf = pdfText(Buffer.from(pdfDoc.output("arraybuffer")));
  return { journalText, dbBytes, shareText, pdf };
}

describe("canary privacy sweep", () => {
  it("no sensitive canary reaches the journal file or the store bytes", async () => {
    const { journalText, dbBytes } = await surfaces();
    assert.ok(journalText.includes("[redacted]"), "redaction ran on the journal file");
    assert.ok(journalText.includes("searchMedicalPlans"), "public tool frames retained");
    for (const [field, value] of Object.entries(CANARIES)) {
      const needle = canaryText(value);
      for (const digit of needle
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)) {
        assert.ok(!journalText.includes(digit), `${field} canary ${digit} in journal file`);
        assert.ok(!dbBytes.includes(digit), `${field} canary ${digit} in store bytes`);
      }
    }
  });

  it("share text carries none of the canaries and no decision id", async () => {
    const { shareText } = await surfaces();
    assert.ok(!shareText.includes("canary-decision-id"), "decision id leaked into share text");
    for (const [field, value] of Object.entries(CANARIES)) {
      for (const digit of canaryText(value)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)) {
        assert.ok(!shareText.includes(digit), `${field} canary ${digit} in share text`);
      }
    }
  });

  it("PDF carries only the deliberately labelled inputs", async () => {
    const { pdf } = await surfaces();
    for (const [field, value] of Object.entries(CANARIES)) {
      const digits = canaryText(value)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const present = digits.some((d) => pdf.includes(d) || pdf.includes(grouped(Number(d))));
      if (PDF_LABELLED.has(field)) {
        assert.ok(present, `${field} is a labelled schedule input and should render`);
      } else {
        assert.ok(!present, `${field} canary reached the PDF schedule`);
      }
    }
  });
});
