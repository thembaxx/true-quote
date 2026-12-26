// Run explicitly against a local server with node scripts/conversation-eval.mjs.
// Uses real provider quota. Only synthetic prompts are sent. The complete
// assistant UI message, including its tool results, goes back on the next turn.
import { readUIMessageStream } from "ai";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";

const loan = "calculateCreditOptions";
const home = "calculateHomeLoanOptions";
const payoff = "calculateCreditCardOptions";
const limit = "searchCreditCards";
const medical = "searchMedicalPlans";
const year = "planMedicalYear";
const family = { adults: 2, children: 1, childAges: [8] };
const pair = (name, ask, follow, tool, args, change) => [
  name,
  ask,
  follow,
  [[tool, args]],
  [[tool, { ...args, ...change }]],
];
const cover = (product, sumInsuredZar, revised, ageYears) => [
  "searchInsuranceQuotes",
  { product, sumInsuredZar, ...(ageYears ? { ageYears } : {}) },
  { sumInsuredZar: revised },
];
const household = { adults: 2, children: 2, childAges: [7, 9] };
const cases = [
  pair(
    "personal",
    "Personal loan of R80 000 over 36 months, I earn R45 000 a month",
    "Change the term to 48 months.",
    loan,
    { principalZar: 80000, termMonths: 36 },
    { termMonths: 48 },
  ),
  pair(
    "home",
    "Home loan of R2 million over 240 months for a house",
    "Use 180 months instead.",
    home,
    { principalZar: 2000000, termMonths: 240 },
    { termMonths: 180 },
  ),
  pair(
    "card payment",
    "I owe R25 000 on my credit card and can pay R2 500 a month",
    "I can pay R3 000 a month instead.",
    payoff,
    { balanceZar: 25000, monthlyPaymentZar: 2500 },
    { monthlyPaymentZar: 3000 },
  ),
  pair(
    "limit",
    "I want a credit card with a R5 000 limit",
    "Raise the limit to R10 000.",
    limit,
    { desiredLimitZar: 5000 },
    { desiredLimitZar: 10000 },
  ),
  pair(
    "car",
    "Car insurance for my car worth R350 000, I am 40 years old",
    "Change the insured value to R290 000.",
    ...cover("car", 350000, 290000, 40),
  ),
  pair(
    "phone",
    "Phone insurance for a phone worth R12 000",
    "Make that R15 000.",
    ...cover("phone", 12000, 15000),
  ),
  pair(
    "contents",
    "Contents cover for household goods worth R180 000, I am 35",
    "Change the insured value to R200 000.",
    ...cover("contents", 180000, 200000, 35),
  ),
  pair(
    "building",
    "Building insurance for a house worth R1 500 000, I am 42 years old",
    "Make that R1 800 000.",
    ...cover("building", 1500000, 1800000, 42),
  ),
  pair(
    "life",
    "Term life cover of R1 million for a 38 year old",
    "Change the cover to R1 200 000.",
    ...cover("life", 1000000, 1200000, 38),
  ),
  pair(
    "medical",
    "Compare medical aid for a family, 2 adults and 3 children aged 5, 7 and 10",
    "Make that 3 adults.",
    medical,
    { adults: 2, children: 3, childAges: [5, 7, 10] },
    { adults: 3 },
  ),
  pair(
    "annual",
    "What will medical aid cost over a whole year for 2 adults and 1 child aged 8?",
    "Make that 3 adults.",
    year,
    family,
    { adults: 3 },
  ),
  pair(
    "household",
    "What will everything cost our household a month in total? We have 2 adults and 2 children aged 7 and 9, monthly income R45 000.",
    "Make that 3 adults.",
    "planHousehold",
    { ...household, monthlyBudgetZar: 13500, suggestedBudget: true },
    { adults: 3 },
  ),
  pair(
    "vehicle",
    "Car loan for a R300 000 car over 60 months, income R60 000",
    "Change the term to 48 months.",
    loan,
    { principalZar: 300000, termMonths: 60 },
    { termMonths: 48 },
  ),
  [
    "mixed",
    "Compare medical aid for 2 adults and 2 children aged 7 and 9, and car cover for my R250 000 car, I am 40",
    "What about the medical aid alone?",
    [
      [medical, household],
      ["searchInsuranceQuotes", { product: "car", sumInsuredZar: 250000, ageYears: 40 }],
    ],
    [[medical, household]],
  ],
  [
    "intake",
    "Compare medical aid for my family",
    "2 adults and 1 child aged 8.",
    "IntakeCard",
    [[medical, family]],
  ],
  [
    "network",
    "Is Netcare hospital covered on the Bonitas plan?",
    "Explain how a hospital network works.",
    "UnavailableCard",
    "prose",
  ],
  [
    "simulation",
    "What would a GP visit cost me out of pocket? We have 2 adults and 1 child aged 8.",
    "What if I need 4 GP visits a year?",
    [[medical, family]],
    [[year, { ...family, gpVisitsPerYear: 4 }]],
  ],
  [
    "explain",
    "What is a co-payment on medical aid?",
    "How is that different from an excess?",
    "prose",
    "prose",
  ],
];

function passes(row, expected) {
  if (row.error || row.status !== 200 || !row.calls) return false;
  if (typeof expected === "string")
    return (
      row.calls.length === 0 &&
      (expected === "prose"
        ? !!row.answer.trim() && !row.cards.length
        : row.cards.includes(expected))
    );
  return (
    row.calls.length === expected.length &&
    expected.every(([tool, args]) =>
      row.calls.some(
        ([actual, input, keys, count]) =>
          actual === tool &&
          keys.length &&
          count !== 0 &&
          Object.entries(args).every(([key, value]) => isDeepStrictEqual(value, input[key])),
      ),
    )
  );
}

async function run() {
  let passed = 0;
  for (const [name, ask, follow, first, second] of cases) {
    const messages = [],
      id = crypto.randomUUID();
    for (const [text, expected] of [
      [ask, first],
      [follow, second],
    ]) {
      messages.push({ id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text }] });
      const start = Date.now();
      const row = { name, text };
      try {
        const r = await fetch("http://localhost:3000/api/generate-ui", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify({ id, messages }),
          signal: AbortSignal.timeout(70000),
        });
        row.status = r.status;
        const body = await r.text();
        row.ms = Date.now() - start;
        if (!r.ok) throw Error("HTTP " + r.status);
        const chunks = body
          .split("\n")
          .filter((s) => s.startsWith("data: {"))
          .map((s) => JSON.parse(s.slice(6)));
        let reply;
        for await (const message of readUIMessageStream({
          stream: ReadableStream.from(chunks),
          onError: () => {
            row.error = "stream";
          },
        }))
          reply = message;
        if (!reply) throw Error("Missing reply");
        messages.push(reply);
        row.calls = reply.parts
          .filter((x) => x.type.startsWith("tool-"))
          .map((x) => [
            x.type.slice(5),
            x.input,
            Object.keys(x.output ?? {}),
            (x.output?.options ?? x.output?.quotes ?? x.output?.parts)?.length,
          ]);
        row.answer = reply.parts
          .filter((x) => x.type === "text")
          .map((x) => x.text)
          .join("");
        row.cards = [...new Set(body.match(/\b[A-Z][a-zA-Z]+Card\b/g))];
      } catch (e) {
        row.error = e.name;
      }
      row.pass = passes(row, expected);
      console.log(JSON.stringify(row));
      if (row.pass) passed++;
      if (row.status === 429) throw Error("Rate limited. Stop the run.");
      await delay(3100);
      if (row.error) break;
    }
  }
  console.error(`${passed}/${cases.length * 2} turns passed`);
  if (passed !== cases.length * 2) process.exitCode = 1;
}
await run();
