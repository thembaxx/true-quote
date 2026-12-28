import "@/lib/zod-jitless";
import { tool } from "ai";
import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import {
  searchMedical,
  outOfPocket,
  annualShortfall,
  searchMedicalYear,
} from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import {
  searchCreditCard,
  searchCreditCards as searchCardsByLimit,
} from "@/lib/engine/credit-card";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { householdTotal } from "@/lib/engine/household";
import {
  PLAN_IDS,
  medicalYearSearchSchema,
  creditCardLimitSearchSchema,
  creditCardSearchSchema,
  creditSearchSchema,
  homeLoanSearchSchema,
  householdSchema,
  insuranceSearchSchema,
  medicalSearchSchema,
} from "@/lib/inputs";

// The decision endpoint re-derives quotes from these same schemas, so the tool
// inputs and the lock check cannot drift apart.
const medicalSchema = medicalSearchSchema;
const insuranceSchema = insuranceSearchSchema;
const creditSchema = creditSearchSchema;

const simulateSchema = z.object({
  planId: z.enum(PLAN_IDS).describe("Medical plan id from searchMedicalPlans results"),
  scenario: z
    .enum(["gp_visit", "specialist", "day_surgery", "hospital_admission", "chronic_medication"])
    .describe("Healthcare scenario to simulate"),
});

export const searchMedicalPlans = tool({
  description:
    "Compare South African medical aid premiums only for a known household. Requires stated adult and child counts. Never infer counts from family or use for hospital coverage or network lookups. Returns indicative monthly premiums, sorted cheapest first.",
  inputSchema: medicalSchema,
  execute: async (input) => ({ inputs: input, ...searchMedical(input) }),
});

export const searchInsuranceQuotes = tool({
  description:
    "Look up a published phone schedule at the original purchase price. Other products require a policy quote. Never infer a premium or excess from age or cover.",
  inputSchema: insuranceSchema,
  execute: async (input) => ({ inputs: input, ...searchInsurance(input) }),
});

export const calculateCreditOptions = tool({
  description:
    "Calculate personal loan options for an amount and term, using the upper rate in published ranges with example fees before credit life. These are scenarios, not lender quotations.",
  inputSchema: creditSchema,
  execute: async (input) => ({ inputs: input, ...searchCredit(input) }),
});

export const searchCreditCards = tool({
  description:
    "Compare published card account fees for a requested limit. Never promise the requested limit or assume an interest rate. This is opening a card at that limit, never settling a balance.",
  inputSchema: creditCardLimitSearchSchema,
  execute: async (input) => ({ inputs: input, ...searchCardsByLimit(input) }),
});

export const calculateCreditCardOptions = tool({
  description:
    "Model the upper published rate for an outstanding credit card balance at a fixed monthly payment: months to settle, total cost and the balance over time. This is revolving card credit, never a personal loan.",
  inputSchema: creditCardSearchSchema,
  execute: async (input) => ({ inputs: input, ...searchCreditCard(input) }),
});

export const calculateHomeLoanOptions = tool({
  description:
    "Compare published home loan fees using the same dated SARB prime scenario. Use the principal after deposit. Includes upfront initiation and monthly fees. Excludes registration, transfer and insurance. No personalised rates or lender ranking.",
  inputSchema: homeLoanSearchSchema,
  execute: async (input) => ({ inputs: input, ...searchHomeLoan(input) }),
});

export const simulateOutOfPocket = tool({
  description:
    "Simulate what a chosen medical plan pays and the out-of-pocket amount for one healthcare scenario.",
  inputSchema: simulateSchema,
  execute: async ({ planId, scenario }) => {
    const plan = MEDICAL_PLANS.find((p) => p.id === planId);
    if (!plan) return { error: `Unknown planId: ${planId}` };
    const result = outOfPocket(plan, scenario);
    return {
      ...result,
      coPaymentZar: result.outOfPocketZar,
      annualShortfallZar: annualShortfall(plan),
      caveat: "Simulation uses typical benchmark costs, not a quote for your specific treatment.",
    };
  },
});

export const planMedicalYear = tool({
  description:
    "Price every medical plan over twelve months: annual premiums, the expected out-of-pocket gap for a year of care, and the annual total, sorted cheapest annual total first.",
  inputSchema: medicalYearSearchSchema,
  execute: async (input) => ({ inputs: input, ...searchMedicalYear(input) }),
});

export const planHousehold = tool({
  description:
    "Total what a household would pay each month and over a year across medical aid, insurance and a personal loan in one answer. Returns the cheapest option in every requested category, the combined totals and the budget gap.",
  inputSchema: householdSchema,
  execute: async (input) => ({ inputs: input, ...householdTotal(input) }),
});

export const tools = {
  searchMedicalPlans,
  searchInsuranceQuotes,
  calculateCreditOptions,
  calculateCreditCardOptions,
  searchCreditCards,
  calculateHomeLoanOptions,
  simulateOutOfPocket,
  planMedicalYear,
  planHousehold,
};
