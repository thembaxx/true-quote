import { searchMedical } from "@/lib/engine/medical";
import { searchCredit } from "@/lib/engine/credit";
import { searchCreditCard } from "@/lib/engine/credit-card";
import { searchInsurance } from "@/lib/engine/insurance";
import { formatZar as rand, toCents, toZar } from "@/lib/engine/money";

// Keep the engine and its rate tables on the server. Send only the illustrated rows.
type Source = {
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
  finePrintCatch: string;
};
function row(
  data: Source,
  name: string,
  product: string,
  monthly: number,
  total: number,
  risk: string,
) {
  return {
    name,
    product,
    monthlyCents: toCents(monthly),
    totalCents: toCents(total),
    monthly: rand(monthly),
    total: rand(total),
    risk,
    catchText: data.finePrintCatch,
    source: data.sourceUrl,
    version: data.rateCardVersion,
    date: data.effectiveFrom,
  };
}
export function homeExamples() {
  const medical = searchMedical({ adults: 1, children: 0, tiers: ["hospital-only"] }).options;
  const cars = searchInsurance({ product: "car", sumInsuredZar: 250000, ageYears: 40 }).quotes;
  const loans = searchCredit({ principalZar: 50000, termMonths: 36 }).options;
  const cards = searchCreditCard({ balanceZar: 10000, monthlyPaymentZar: 1000 }).options;
  const examples = [
    {
      label: "Medical aid",
      question: "Compare hospital plans for me",
      inputs: "One adult · Hospital plans",
      title: "What if I need hospital care?",
      note: "Check the hospital network and admission rules. A co-payment can apply even when you have cover.",
      period: "Annual premiums",
      risk: "Admission co-payment",
      rows: medical
        .filter((o) => o.admissionCopayZar != null)
        .slice(0, 2)
        .map((o) =>
          row(
            o,
            o.scheme,
            o.plan,
            o.monthlyPremiumZar,
            toZar(toCents(o.monthlyPremiumZar) * 12),
            rand(o.admissionCopayZar!),
          ),
        ),
    },
    {
      label: "Car cover",
      question: "Compare car insurance for me",
      inputs: "R250 000 car · Driver aged 40",
      title: "What would I pay after a crash?",
      note: "The excess comes out of your pocket on a claim. Check the type of cover and exclusions before comparing premiums.",
      period: "Annual premiums",
      risk: "Excess per claim",
      rows: cars
        .slice(0, 2)
        .map((o) =>
          row(o, o.provider, o.plan, o.monthlyPremiumZar, o.annualPremiumZar, rand(o.excessZar)),
        ),
    },
    {
      label: "Personal loans",
      question: "Compare personal loans for me",
      inputs: "R50 000 loan · 36 months",
      title: "How much will I repay in total?",
      note: "Check the initiation fee alongside the instalment. The full repayment includes interest and applicable fees.",
      period: "Total repayment",
      risk: "Initiation fee",
      rows: loans
        .slice(0, 2)
        .map((o) =>
          row(
            o,
            o.lender,
            o.product,
            o.monthlyTotalZar,
            o.totalRepayableZar,
            rand(o.initiationFeeZar),
          ),
        ),
    },
    {
      label: "Credit cards",
      question: "Compare credit cards for a R10 000 balance paying R1 000 a month",
      inputs: "R10 000 balance · R1 000 monthly · No new purchases",
      title: "When will the balance be paid off?",
      note: "Fees and interest take a share of every payment. Compare how long the same monthly payment takes to clear each balance.",
      period: "Total repayment",
      risk: "Time to clear",
      rows: cards
        .slice(0, 2)
        .map((o) =>
          row(
            o,
            o.lender,
            o.product,
            o.monthlyPaymentZar,
            o.totalRepayableZar,
            o.monthsToSettle + " months",
          ),
        ),
    },
  ];
  return examples.map((example) => {
    const [a, b] = example.rows;
    function difference(field: "monthlyCents" | "totalCents") {
      if (!a || !b) return "";
      const [low, high] = a[field] < b[field] ? [a, b] : [b, a];
      const gap = high[field] - low[field];
      if (!gap)
        return "Both payments are the same. Compare the total repayment to see the difference.";
      const period =
        field === "monthlyCents"
          ? "per month"
          : example.period === "Annual premiums"
            ? "in annual premiums"
            : "in total repayments";
      return (
        low.name + " costs " + rand(toZar(gap)) + " less than " + high.name + " " + period + "."
      );
    }
    return { ...example, differences: [difference("monthlyCents"), difference("totalCents")] };
  });
}
export type Examples = ReturnType<typeof homeExamples>;
