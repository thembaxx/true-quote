// Live API benchmark. Run with node scripts/household-eval.mjs against localhost:3000.
// Synthetic prompts only. The model path can use paid provider quota.
import { readUIMessageStream } from "ai";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
const family = { adults: 2, children: 2, childAges: [7, 9] };
const car = { product: "car", sumInsuredZar: 250000, ageYears: 40 };
const loan = { principalZar: 80000, termMonths: 36 };
const budget = { ...family, monthlyBudgetZar: 12000 };
const total = { ...budget, insurance: car, loan };
const house = (args) => [["planHousehold", args]];
const med = (args = family) => ["searchMedicalPlans", args];
const insure = (args) => ["searchInsuranceQuotes", args];
const borrow = (args) => ["calculateCreditOptions", args];
const phone = { product: "phone", sumInsuredZar: 12000 };
const mix =
  "Compare medical aid for 2 adults and 2 children aged 7 and 9, and car cover for my R250 000 car, I am 40";
const revised = { ...car, sumInsuredZar: 290000 };
const suggested = { ...family, monthlyBudgetZar: 13500, suggestedBudget: true };
const cases = {
  budget: [
    [
      "What will everything cost our household a month in total? We have 2 adults and 2 children aged 7 and 9, monthly budget R12 000.",
      house(budget),
    ],
    ["Make that 3 adults.", house({ ...budget, adults: 3 })],
    [
      "Our monthly budget is now R15 000.",
      house({ ...budget, adults: 3, monthlyBudgetZar: 15000 }),
    ],
    [
      "What if we need 8 GP visits a year?",
      house({ ...budget, adults: 3, monthlyBudgetZar: 15000, gpVisitsPerYear: 8 }),
    ],
  ],
  bundle: [
    [
      "What is our combined monthly total for medical aid for 2 adults and 2 children aged 7 and 9, car insurance for my car worth R250 000, I am 40, and a personal loan of R80 000 over 36 months? Our monthly budget is R12 000.",
      house(total),
    ],
    ["Change the loan term to 48 months.", house({ ...total, loan: { ...loan, termMonths: 48 } })],
    ["Remove the loan but keep the car cover.", house({ ...budget, insurance: car })],
    ["Change the insured value to R290 000.", house({ ...budget, insurance: revised })],
  ],
  mixed: [
    [mix, [med(), insure(car)]],
    ["Change the insured value to R290 000 and keep the medical aid.", [med(), insure(revised)]],
    [
      "Make that 3 adults, keep the car cover unchanged.",
      [med({ ...family, adults: 3 }), insure(revised)],
    ],
    ["What about the medical aid alone?", [med({ ...family, adults: 3 })]],
  ],
  finance: [
    [
      "Compare phone insurance for a phone worth R12 000 and a personal loan of R80 000 over 36 months, I earn R45 000 a month.",
      [insure(phone), borrow(loan)],
    ],
    [
      "Change the term to 48 months and keep the phone cover.",
      [insure(phone), borrow({ ...loan, termMonths: 48 })],
    ],
    ["Just show the phone cover.", [insure(phone)]],
    ["Make that R15 000.", [insure({ ...phone, sumInsuredZar: 15000 })]],
  ],
  original: [
    [mix, [med(), insure(car)]],
    ["What about the medical aid alone?", [med()]],
  ],
  income: [
    [
      "What will everything cost our household a month in total? We have 2 adults and 2 children aged 7 and 9, monthly income R45 000.",
      house(suggested),
    ],
    ["Make that 3 adults.", house({ ...suggested, adults: 3 })],
    [
      "Our monthly budget is now R10 000.",
      house({ ...family, adults: 3, monthlyBudgetZar: 10000 }),
    ],
    [
      "We now have 1 child aged 12.",
      house({ adults: 3, children: 1, childAges: [12], monthlyBudgetZar: 10000 }),
    ],
  ],
};
function validTotal(output, input) {
  if (!output?.parts || output.unpriced.length) return false;
  const expected = ["medical"];
  if (input.insurance) expected.push("insurance");
  if (input.loan) expected.push("credit");
  const cents = (x) => Math.round(x * 100);
  const sum = (key) => output.parts.reduce((total, p) => total + cents(p[key]), 0);
  return (
    isDeepStrictEqual(expected.sort(), output.parts.map((p) => p.category).sort()) &&
    cents(output.monthlyTotalZar) === sum("monthlyZar") &&
    cents(output.annualTotalZar) === sum("annualZar") &&
    cents(output.budgetGapZar) === cents(input.monthlyBudgetZar) - sum("monthlyZar") &&
    output.withinBudget === output.budgetGapZar >= 0
  );
}
let passed = 0,
  attempts = 0;
for (const [name, turns] of Object.entries(cases)) {
  const id = crypto.randomUUID(),
    messages = [];
  for (const [text, expected] of turns) {
    attempts++;
    messages.push({ id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text }] });
    const row = { name, text };
    const start = Date.now();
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
      if (!r.ok) throw Error();
      const chunks = body
        .split("\n")
        .filter((s) => s.startsWith("data: {"))
        .map((s) => JSON.parse(s.slice(6)));
      let reply;
      for await (const m of readUIMessageStream({
        stream: ReadableStream.from(chunks),
        onError: () => {
          row.error = "stream";
        },
      }))
        reply = m;
      if (!reply) throw Error();
      messages.push(reply);
      const calls = reply.parts.filter((p) => p.type.startsWith("tool-"));
      row.calls = calls.map((p) => [p.type.slice(5), p.input]);
      row.results = calls.map(({ output: o }) =>
        o?.parts
          ? {
              categories: o.parts.map((p) => p.category),
              monthly: o.monthlyTotalZar,
              annual: o.annualTotalZar,
              gap: o.budgetGapZar,
            }
          : (o?.options ?? o?.quotes)?.length,
      );
      row.pass =
        !row.error &&
        calls.length === expected.length &&
        expected.every(([tool, input]) =>
          calls.some(
            (p) =>
              p.type === "tool-" + tool &&
              isDeepStrictEqual(input, p.input) &&
              (tool === "planHousehold"
                ? validTotal(p.output, input)
                : (p.output?.options ?? p.output?.quotes)?.length > 0),
          ),
        );
      if (row.pass) passed++;
    } catch (e) {
      row.error = e.name;
      row.pass = false;
    }
    console.log(JSON.stringify(row));
    if (row.status === 429) throw Error("Rate limited");
    await delay(3100);
    if (row.error) break;
  }
}
console.error(`${passed}/${attempts} turns passed`);
if (passed !== Object.values(cases).flat().length) process.exitCode = 1;
