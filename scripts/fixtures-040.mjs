import "./lib/alias-hooks.mjs";
const { searchCredit } = await import("../src/lib/engine/credit.ts");
const { searchInsurance } = await import("../src/lib/engine/insurance.ts");
const { buildSpecFromToolParts } = await import("../src/lib/deterministic-spec.ts");
function priced(tool, inputs, engine, text) {
  const part = {
    type: "tool-" + tool,
    toolCallId: "fixture",
    state: "output-available",
    input: inputs,
    output: { inputs, ...engine(inputs) },
  };
  const spec = buildSpecFromToolParts([part]);
  if (!spec) throw Error("Missing fixture");
  const data = [
    ["root", spec.root],
    ...Object.entries(spec.elements).map(([key, value]) => ["elements/" + key, value]),
  ].map(([key, value]) => ({
    type: "data-spec",
    data: { type: "patch", patch: { op: "add", path: "/" + key, value } },
  }));
  return [
    { role: "user", id: "example", parts: [{ type: "text", text }] },
    { role: "assistant", id: "answer", parts: [part, ...data] },
  ];
}
const examples = {
  loan: priced(
    "calculateCreditOptions",
    { principalZar: 50000, termMonths: 36 },
    searchCredit,
    "Compare a personal loan of R50 000 over 36 months.",
  ),
  car: priced(
    "searchInsuranceQuotes",
    { product: "car", sumInsuredZar: 250000, ageYears: 35 },
    searchInsurance,
    "Compare car cover for a car worth R250 000. I am 35.",
  ),
};
process.stdout.write(JSON.stringify(examples));
