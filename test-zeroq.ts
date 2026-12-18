import { tools } from "@/lib/tools";
import { searchInsurance } from "@/lib/engine/insurance";

const cases = [
  {
    name: "car",
    input: { product: "car", sumInsuredZar: 200000, ageYears: 35, providers: ["Discovery Health"] },
  },
  {
    name: "life",
    input: { product: "life", sumInsuredZar: 1000000, ageYears: 40, providers: ["Naked"] },
  },
  {
    name: "contents",
    input: { product: "contents", sumInsuredZar: 100000, ageYears: 30, providers: ["Naked"] },
  },
] satisfies { name: string; input: Parameters<typeof searchInsurance>[0] }[];

for (const { name, input } of cases) {
  const out = await tools.searchInsuranceQuotes.execute(input, {
    toolCallId: name,
    messages: [],
    context: {},
  });
  if (!("quotes" in out)) {
    throw new Error(`Expected completed insurance results for ${name}`);
  }
  console.log(name, "quotes:", out.quotes.length, "caveats:", JSON.stringify(out.caveats));
}
