import { tools } from "@/lib/tools";
import { searchInsurance } from "@/lib/engine/insurance";
import { it } from "vitest";

const cases = [
  {
    name: "car+Discovery",
    input: { product: "car", sumInsuredZar: 200000, ageYears: 35, providers: ["Discovery Health"] },
  },
  {
    name: "life+Naked",
    input: { product: "life", sumInsuredZar: 1000000, ageYears: 40, providers: ["Naked"] },
  },
  {
    name: "contents+Naked",
    input: { product: "contents", sumInsuredZar: 100000, ageYears: 30, providers: ["Naked"] },
  },
  {
    name: "building+Naked",
    input: { product: "building", sumInsuredZar: 1000000, ageYears: 35, providers: ["Naked"] },
  },
] satisfies { name: string; input: Parameters<typeof searchInsurance>[0] }[];

it("probe zero-quote inputs", async () => {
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
});
