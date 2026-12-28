import { affinity, stratum } from "../data/published-cover";
import { quoteProducts, type QuoteKind } from "../quote-products";
import { monthlyInterestCents, toCents, toZar, formatZar } from "./money";

export type Entries = Record<string, string>;
export type Field = {
  key: string;
  label: string;
  min: number;
  max: number;
  integer?: boolean;
  options?: readonly string[];
};
const cash = (key: string, label: string, min = 0): Field => ({
  key,
  label: label + " (R)",
  min,
  max: 100_000_000,
});
const count = (key: string, label: string, min: number, max: number): Field => ({
  key,
  label,
  min,
  max,
  integer: true,
});
const term = count("term", "Term in months", 1, 360);
const fees = cash("fees", "Upfront fees");
const debtFields = (n: number) => [
  cash("settlement" + n, "Settlement amount", 0.01),
  cash("payment" + n, "Monthly payment", 0.01),
  count("remaining" + n, "Months left", 1, 600),
];
export function quoteFields(kind: QuoteKind, debts: number): Field[] {
  switch (quoteProducts[kind].engine) {
    case "residual":
      return [
        cash("price", "Car price", 0.01),
        cash("deposit", "Deposit"),
        term,
        { key: "rate", label: "Annual interest (%)", min: 0, max: 100 },
        cash("balloon", "Balloon due at the end"),
        cash("monthly", "Monthly fees and cover"),
        fees,
      ];
    case "settlements":
      return [
        ...Array.from({ length: debts }, (_, i) => debtFields(i)).flat(),
        cash("principal", "Settlement funds in new quote", 0.01),
        cash("newPayment", "All-in monthly payment", 0.01),
        term,
        fees,
      ];
    case "benefit":
      return [
        count("age", "Main member’s age", 18, 74),
        count("extra", "Extra relatives aged " + affinity.extra.minAge + "+", 0, 100),
      ];
    case "plan":
      return [
        count("age", "Oldest member’s age", 0, 125),
        { ...count("family", "Medical aid members", 0, 1), options: ["Individual", "Family"] },
      ];
  }
}
type Amount = {
  cents: number;
  basis: "monthly" | "upfront" | "final" | "annual" | "total" | "benefit";
};
export type CheckRow = {
  name: string;
  condition: string;
  primary: Amount & { basis: "monthly" };
  facts: [string, Amount | string][];
  basis: string;
};
const perMonth = (cents: number) => ({ cents, basis: "monthly" as const });
const money = (cents: number, basis: Amount["basis"] = "total"): Amount => ({ cents, basis });
export function amountText(value: Amount | string) {
  return typeof value === "string" ? value : formatZar(toZar(value.cents));
}
type Check = { rows: CheckRow[]; note: string };
function vehicle(v: Record<string, number>): Check {
  const principal = v.price - v.deposit;
  if (principal <= 0 || v.balloon >= principal)
    throw Error("The deposit must be below the price and the balloon below the amount financed.");
  let balloonTotal = 0;
  const rows = [...new Set([v.balloon, 0])].map((balloon): CheckRow => {
    const rate = v.rate / 1200;
    // The residual stays outstanding and earns interest through the last month.
    const payment = Math.round(
      rate === 0
        ? (principal - balloon) / v.term
        : ((principal - balloon) * rate) / -Math.expm1(-v.term * Math.log1p(rate)) + balloon * rate,
    );
    let balance = principal;
    for (let month = 1; month < v.term; month++) {
      balance += monthlyInterestCents(balance, v.rate) - payment;
      if (balance <= 0) throw Error("Check the amount and term. This balance would settle early.");
    }
    const last = balance + monthlyInterestCents(balance, v.rate) + v.monthly;
    const regular = payment + v.monthly;
    const total = regular * (v.term - 1) + last + v.fees;
    balloonTotal += balloon ? total : -total;
    return {
      name: balloon ? "With balloon" : "Without balloon",
      basis: balloon ? "residual" : "level",
      condition: balloon
        ? amountText(money(balloon)) +
          " balloon included in the last payment. Interest runs on that balance too."
        : "No balloon. The last instalment includes any rounding adjustment.",
      primary: perMonth(v.term === 1 ? last : regular),
      facts: [
        ["Financed", money(principal)],
        ["Monthly fees and cover", money(v.monthly, "monthly")],
        ["Deposit and upfront fees", money(v.deposit + v.fees, "upfront")],
        ["Last payment", money(last, "final")],
        ["Total repayable incl. fees", money(total)],
        ["Cost of credit incl. cover", money(total - principal)],
        ["Including deposit", money(total + v.deposit)],
      ],
    };
  });

  return {
    rows,
    note:
      (balloonTotal > 0
        ? "The balloon adds " + amountText(money(balloonTotal)) + " to the total. "
        : "") +
      "Fixed at " +
      v.rate +
      "% a year for " +
      v.term +
      " months. Interest accrues monthly, with payments in arrears. Check the dealer’s payment dates.",
  };
}
function settlements(v: Record<string, number>, debts: number): Check {
  let current = 0,
    total = 0,
    settle = 0,
    end = 0;
  for (let i = 0; i < debts; i++) {
    current += v["payment" + i];
    total += v["payment" + i] * v["remaining" + i];
    settle += v["settlement" + i];
    end = Math.max(end, v["remaining" + i]);
  }
  if (settle !== v.principal)
    throw Error(
      "The quote must settle exactly " +
        amountText(money(settle)) +
        ". Check all settlement letters and exclude extra cash.",
    );
  const replacement = v.newPayment * v.term + v.fees;
  if (v.newPayment * v.term < settle)
    throw Error(
      "The new payments do not cover the settlements. Check the term and include every payment.",
    );
  const delta = replacement - total;
  const change = v.newPayment - current;
  return {
    note: "Assumes fixed payments through each final month. Current payments drop as debts end. Settlement funds are already included in the new repayments.",
    rows: [
      {
        name: "Replacement quote",
        basis: "replacement",
        condition:
          (delta === 0
            ? "Same remaining cost."
            : amountText(money(Math.abs(delta))) +
              (delta > 0 ? " more" : " less") +
              " to repay overall.") + (v.term > end ? " You stay in debt longer." : ""),
        primary: perMonth(v.newPayment),
        facts: [
          ["Current monthly payments", money(current, "monthly")],
          [
            "First month " + (change > 0 ? "increase" : "reduction"),
            money(Math.abs(change), "monthly"),
          ],
          ["Current time left", end + " months"],
          ["New term", v.term + " months"],
          ["Settlement total", money(settle)],
          ["Upfront fees", money(v.fees, "upfront")],
          ["Current remaining payments", money(total)],
          ["New total incl. fees", money(replacement)],
        ],
      },
    ],
  };
}
function benefit(v: Record<string, number>): Check {
  const band = v.age < 40 ? 0 : v.age < 60 ? 1 : v.age < 70 ? 2 : 3;
  const rows: CheckRow[] = [];
  for (const plan of affinity.bands) {
    const premium = plan.monthly[band];
    if (premium === null) continue;
    const monthly = toCents(premium + affinity.extra.monthly * v.extra);
    const facts: CheckRow["facts"] = [
      ["Main benefit", money(toCents(plan.benefit), "benefit")],
      ["Base premium", money(toCents(premium), "monthly")],
    ];
    if (v.extra)
      facts.push(
        ["Extra relatives", String(v.extra)],
        ["Benefit per extra relative", money(toCents(affinity.extra.benefit), "benefit")],
        ["Extra premiums", money(toCents(v.extra * affinity.extra.monthly), "monthly")],
      );
    facts.push(["Twelve premiums", money(monthly * 12, "annual")]);
    rows.push({
      name: formatZar(plan.benefit) + " cover",
      basis: String(plan.benefit),
      primary: perMonth(monthly),
      condition: affinity.condition,
      facts,
    });
  }
  return {
    rows,
    note: "One provider. Confirm family payouts and limits with Affinity.",
  };
}
function plan(v: Record<string, number>): Check {
  const band = v.age <= 35 ? 0 : v.age < 65 ? 1 : 2;
  const rows = stratum.plans.map((p): CheckRow => {
    const monthly = toCents((v.family ? p.family : p.individual)[band]);
    return {
      name: p.name,
      basis: "gap",
      primary: perMonth(monthly),
      condition: stratum.condition,
      facts: [
        ["Gap benefit", p.gap + "%"],
        ["Admission and procedure co-payments", p.coPay],
        ["Overall limit per person per year", money(toCents(stratum.limit), "benefit")],
        ["Twelve premiums", money(monthly * 12, "annual")],
      ],
    };
  });
  return {
    rows: rows.sort((a, b) => a.primary.cents - b.primary.cents),
    note: "Three Stratum options. Check covered procedures before switching.",
  };
}
const calculators = { residual: vehicle, settlements, benefit, plan };
export function checkQuote(kind: QuoteKind, entries: Entries, debts = 2): Check {
  if (!Number.isInteger(debts) || debts < 2 || debts > 12)
    throw Error("Compare two to twelve debts.");
  const values: Record<string, number> = {};
  for (const field of quoteFields(kind, debts)) {
    const raw = (entries[field.key] ?? "").trim();
    const n = Number(raw.replaceAll(" ", "").replace(",", "."));
    if (
      !/^(?:\d+|\d{1,3}(?: \d{3})+)(?:[.,]\d{1,2})?$/.test(raw) ||
      n < field.min ||
      n > field.max ||
      (field.integer && !Number.isInteger(n))
    )
      throw Error(
        "Check " +
          field.label +
          ". Enter " +
          (field.integer ? "a whole number" : "a number with at most two decimal places") +
          " between " +
          field.min +
          " and " +
          field.max +
          ".",
      );
    values[field.key] = field.integer || field.key === "rate" ? n : toCents(n);
  }
  return calculators[quoteProducts[kind].engine](values, debts);
}
