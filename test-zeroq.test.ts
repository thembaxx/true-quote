import { tools } from "@/lib/tools";

const cases = [
  ["car+Discovery", { product: "car", sumInsuredZar: 200000, ageYears: 35, providers: ["Discovery Health"] }],
  ["life+Naked", { product: "life", sumInsuredZar: 1000000, ageYears: 40, providers: ["Naked"] }],
  ["contents+Naked", { product: "contents", sumInsuredZar: 100000, ageYears: 30, providers: ["Naked"] }],
  ["building+Naked", { product: "building", sumInsuredZar: 1000000, ageYears: 35, providers: ["Naked"] }],
];

it("probe zero-quote inputs", async () => {
  for (const [name, input] of cases) {
    const out = await tools.searchInsuranceQuotes.execute(input, {});
    console.log(name, "quotes:", out.quotes.length, "caveats:", JSON.stringify(out.caveats));
  }
});