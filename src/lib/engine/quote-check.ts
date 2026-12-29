import { policyCost, searchInsurance, claimExcessCents } from "./insurance";
import { INSURANCE_PLANS } from "../data/insurance-plans";
import { INSURANCE_PRODUCTS } from "../products";
import { loanSchedule } from "./agreement";
import { cardPayoff } from "./credit-card";
import {
  affinity,
  stratum,
  stratum27,
  sirago,
  turnberry,
  familySchedules,
  type CoverSource,
} from "../data/published-cover";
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
const benefits = [0, 5000, 10000, 15000, 20000, 30000, 50000];
export function quoteFields(kind: QuoteKind, debts: number, entries: Entries = {}): Field[] {
  switch (quoteProducts[kind].engine) {
    case "policy": {
      const product = INSURANCE_PRODUCTS[Number(entries.product)];
      const fields: Field[] = [
        {
          ...count("product", "Cover type", 0, INSURANCE_PRODUCTS.length - 1),
          options: ["Car", "Building", "Contents", "Life", "Phone"],
        },
      ];
      if (!product) return fields;
      if (product === "phone") {
        fields.push({
          ...count("schedule", "Pricing source", 0, 1),
          options: ["My insurer quotes", "Ackermans in-store tariff"],
        });
        if (entries.schedule === "1")
          return [...fields, count("purchase", "New phone price (R)", 1, 8000)];
      }
      fields.push({
        ...count("compare", "Quotes to check", 0, 1),
        options: ["One quote", "Compare two quotes"],
      });
      for (const suffix of entries.compare === "1" ? ["A", "B"] : ["A"]) {
        fields.push(
          cash(
            "cover" + suffix,
            product === "building"
              ? "Rebuild cover"
              : product === "life"
                ? "Life benefit"
                : "Insured value",
            0.01,
          ),
          {
            ...count("billing" + suffix, "Premium frequency", 0, 1),
            options: ["Monthly", "Annual"],
          },
          cash("premium" + suffix, "Premium including fees", 0.01),
        );
        if (product !== "life") fields.push(cash("excess" + suffix, "Full excess for this claim"));
      }
      return fields;
    }
    case "mortgage":
      return [
        cash("principal", "Loan after deposit", 0.01),
        term,
        { key: "rate", label: "Annual interest (%)", min: 0, max: 100 },
        cash("service", "Monthly service fee"),
        cash("initiation", "Initiation fee"),
        {
          ...count("financed", "Initiation fee payment", 0, 1),
          options: ["Upfront", "Added to the loan"],
        },
        cash("insurance", "Monthly insurance"),
      ];
    case "agreement":
      return [
        cash("principal", "Cash received", 0.01),
        term,
        { key: "rate", label: "Annual interest (%)", min: 0, max: 100 },
        cash("service", "Monthly service fee"),
        cash("initiation", "Initiation fee"),
        {
          ...count("financed", "Initiation fee payment", 0, 1),
          options: ["Upfront", "Added to the loan"],
        },
        {
          ...count("lifeBasis", "Credit life basis", 0, 1),
          options: ["Fixed monthly or none", "Per R1 000 outstanding"],
        },
        cash("life", entries.lifeBasis === "1" ? "Premium per R1 000" : "Monthly premium"),
      ];
    case "statement":
      return [
        cash("balance", "Balance owed", 0.01),
        cash("payment", "Monthly payment", 0.01),
        { key: "rate", label: "Annual interest (%)", min: 0, max: 100 },
        cash("service", "Monthly fees and cover"),
      ];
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
        ...(entries.tier === undefined
          ? []
          : [
              {
                ...count("tier", "Main benefit", 0, benefits.length - 1),
                options: benefits.map((n) => (n ? formatZar(n) : "All amounts")),
              },
            ]),
      ];
    case "plan":
      return [
        count("age", "Oldest member’s age", 0, 125),
        ...(entries.edition === undefined
          ? []
          : [{ ...count("edition", "Rate year", 0, 1), options: ["2026", "2027"] }]),
        ...(entries.edition === "1"
          ? [
              count("dependants", "Dependants", 0, 7),
              ...(Number(entries.dependants) > 0
                ? [count("holder", "Policyholder’s age", 18, 125)]
                : []),
            ]
          : [
              {
                ...count("family", "Medical aid members", 0, 1),
                options: ["Individual", "Family"],
              },
            ]),
      ];
  }
}
type Amount = {
  cents: number;
  basis: "monthly" | "upfront" | "final" | "annual" | "total" | "benefit";
};
export type CheckRow = {
  source?: CoverSource;
  name: string;
  condition: string;
  primary: Amount & { basis: "monthly" };
  insured?: [string, Amount];
  annual?: Amount;
  withClaim?: Amount;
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
      source: affinity,
      condition: affinity.condition,
      facts,
    });
  }
  // Extra relatives cannot be silently dropped to get a lower price.
  if (!v.extra && v.tier !== undefined) {
    for (const source of familySchedules) {
      const i = source.through.findIndex((max) => v.age <= max);
      if (i < 0) continue;
      source.benefitsZar.forEach((amount, j) => {
        const monthly = toCents(source.monthlyZar[i][j]);
        rows.push({
          source,
          name: formatZar(amount) + " family cover",
          basis: String(amount),
          primary: perMonth(monthly),
          condition: source.condition,
          facts: [
            ["Main and spouse benefit each", money(toCents(amount), "benefit")],
            ["Twelve premiums", money(monthly * 12, "annual")],
          ],
        });
      });
    }
  }
  const target = benefits[v.tier ?? 0];
  const selected = rows
    .filter((row) => !target || Number(row.basis) === target)
    .sort((a, b) => Number(a.basis) - Number(b.basis) || a.primary.cents - b.primary.cents);
  if (!selected.length)
    throw Error(
      "No published rate matches this age and family for that benefit. Choose All amounts to see available cover.",
    );
  return {
    rows: selected,
    note: v.extra
      ? "Only Affinity publishes an extra-relative rate in these tables. Confirm eligibility and family limits."
      : "Compare the same main benefit. Spouse and child payouts vary. Confirm current terms before applying.",
  };
}
function plan(v: Record<string, number>): Check {
  const current = v.edition === 1;
  const family = current ? v.dependants > 0 : !!v.family;
  const band = v.age <= 35 ? 0 : v.age < 65 ? 1 : 2;
  const schedule = current ? stratum27 : stratum;
  const rows = schedule.plans.map((p): CheckRow => {
    const monthly = toCents((family ? p.family : p.individual)[band]);
    return {
      source: schedule,
      name: p.name,
      basis: "gap",
      primary: perMonth(monthly),
      condition: schedule.condition,
      facts: [
        ["Gap benefit", p.gap + "%"],
        ["Admission and procedure co-payments", p.coPay],
        ["Overall limit per person per year", money(toCents(schedule.limit), "benefit")],
        ["Twelve premiums", money(monthly * 12, "annual")],
      ],
    };
  });
  if (current) {
    const holder = family ? v.holder : v.age;
    if (holder > v.age) throw Error("The oldest member’s age must include the policyholder.");
    for (const p of sirago.plans) {
      const monthly = toCents((family ? p.family : p.individual)[holder < 65 ? 0 : 1]);
      rows.push({
        name: p.name,
        source: sirago,
        condition: sirago.condition,
        basis: "gap",
        primary: perMonth(monthly),
        facts: [
          ["In-hospital gap benefit", "Additional 500%"],
          ["Penalty co-payments per year", p.penalty],
          ["Annual limit per person from April", money(toCents(232000), "benefit")],
          ["Twelve premiums", money(monthly * 12, "annual")],
        ],
      });
    }
    if (v.dependants <= 4) {
      const ageBand = turnberry.through.findIndex((max) => v.age <= max);
      const monthly = toCents(turnberry.monthlyZar[ageBand][v.dependants]);
      rows.push({
        name: "Dynamic",
        source: turnberry,
        condition: turnberry.condition,
        basis: "gap",
        primary: perMonth(monthly),
        facts: [
          ["In-hospital cover", "Up to 500% of the scheme rate"],
          ["Outside-network hospital penalty", "One admission up to R11 000 per family per year"],
          ["Twelve premiums", money(monthly * 12, "annual")],
        ],
      });
    }
  }
  return {
    rows: rows.sort((a, b) => a.primary.cents - b.primary.cents),
    note: current
      ? (v.dependants > 4 ? "Turnberry has no published price here above four dependants. " : "") +
        "2027 premiums, lowest first. Benefit percentages use different bases. Confirm eligibility and limits."
      : "2026 Stratum schedule only. Choose 2027 to compare other providers.",
  };
}
function agreement(v: Record<string, number>): Check {
  const schedule = loanSchedule({
    principal: v.principal,
    months: v.term,
    rate: v.rate,
    service: v.service,
    initiation: v.initiation,
    financeFee: !!v.financed,
    life: { kind: v.lifeBasis ? "balance" : "fixed", cents: v.life },
  });
  return {
    note:
      "First payment at " +
      v.rate +
      "% a year. Monthly interest on opening balances. Check payment dates and rounding against the agreement.",
    rows: [
      {
        name: "Personal loan quote",
        basis: "loan",
        primary: perMonth(schedule.first),
        condition:
          (v.financed
            ? "The financed fee also earns interest. "
            : "The initiation fee is paid upfront. ") +
          (v.lifeBasis
            ? "Credit life falls with the opening balance."
            : "Monthly cover stays fixed."),
        facts: [
          ["Amount financed", money(schedule.financed)],
          ["Upfront cost", money(schedule.upfront, "upfront")],
          ["Last instalment", money(schedule.last, "final")],
          ["Total interest", money(schedule.interest)],
          ["Total credit life", money(schedule.cover)],
          ["Total service fees", money(schedule.serviceTotal)],
          ["Cost above cash received", money(schedule.total - v.principal)],
          ["Total repayable", money(schedule.total)],
        ],
      },
    ],
  };
}
function statement(v: Record<string, number>): Check {
  const payoff = cardPayoff(
    { annualRatePct: v.rate, monthlyFeeZar: toZar(v.service) },
    toZar(v.balance),
    toZar(v.payment),
  );
  if (!payoff.settleable)
    throw Error(
      "This payment does not clear the balance within the modelled period. Try increasing it.",
    );
  const last = payoff.totalPaidCents - v.payment * (payoff.months - 1);
  return {
    note:
      "Assumes monthly interest at " +
      v.rate +
      "% a year and no further spending. Actual daily interest and billing dates may change the result.",
    rows: [
      {
        name: "Credit card payoff",
        basis: "statement",
        primary: perMonth(Math.min(v.payment, payoff.totalPaidCents)),
        condition:
          "Fees and interest come out of each payment. Confirm the minimum due on your statement.",
        facts: [
          ["Time to settle", payoff.months + (payoff.months === 1 ? " month" : " months")],
          ["Final payment", money(last, "final")],
          ["Total fees", money(v.service * payoff.months)],
          ["Total interest", money(payoff.totalPaidCents - v.balance - v.service * payoff.months)],
          ["Cost above balance", money(payoff.totalPaidCents - v.balance)],
          ["Total repayable", money(payoff.totalPaidCents)],
        ],
      },
    ],
  };
}
function mortgage(v: Record<string, number>): Check {
  const terms = {
    principal: v.principal,
    months: v.term,
    rate: v.rate,
    service: v.service,
    initiation: v.initiation,
    financeFee: !!v.financed,
    life: { kind: "fixed" as const, cents: v.insurance },
  };
  const schedule = loanSchedule(terms);
  const higher = v.rate <= 98 ? loanSchedule({ ...terms, rate: v.rate + 2 }) : null;
  const facts: CheckRow["facts"] = [
    ["Amount financed", money(schedule.financed)],
    ["Upfront initiation fee", money(schedule.upfront, "upfront")],
    ["Last instalment", money(schedule.last, "final")],
    ["Total interest", money(schedule.interest)],
    ["Total service fees", money(schedule.serviceTotal)],
    ["Total insurance", money(schedule.cover)],
    ["Total repayable", money(schedule.total)],
  ];
  if (higher) facts.push(["Monthly at " + (v.rate + 2).toFixed(2) + "%", perMonth(higher.first)]);
  return {
    note:
      "Assumes " +
      v.rate +
      "% a year with monthly interest and unchanged fees and insurance. Daily interest and future rate changes can alter payments.",
    rows: [
      {
        name: "Home loan quote",
        basis: "bond",
        primary: perMonth(schedule.first),
        condition:
          (v.financed
            ? "Initiation earns interest on the loan. "
            : "Initiation is paid upfront. ") +
          "Excludes deposit, registration, legal and transfer costs.",
        facts,
      },
    ],
  };
}
function policy(v: Record<string, number>): Check {
  const product = INSURANCE_PRODUCTS[v.product];
  if (!product) throw Error("Choose a type of insurance.");
  if (product === "phone" && v.schedule === 1) {
    const q = searchInsurance({ product, sumInsuredZar: v.purchase, providers: ["Ackermans"] })
      .quotes[0];
    const plan = INSURANCE_PLANS.find((row) => row.id === q?.planId);
    if (!q || !plan) throw Error("This tariff is unavailable. Choose your insurer quotes instead.");
    const firstClaim = policyCost(toCents(q.annualPremiumZar), true, toCents(q.excessZar));
    const facts: CheckRow["facts"] = [
      ["Original price", money(toCents(v.purchase))],
      ["Twelve premiums", money(toCents(q.annualPremiumZar))],
      ["First damage excess", money(toCents(q.excessZar))],
    ];
    for (const count of [1, 2, 3]) {
      const excess = claimExcessCents(plan, v.purchase, count);
      if (excess === null) throw Error("Confirm the excess on your policy.");
      facts.push([
        "Year with " + count + (count === 1 ? " damage claim" : " damage claims"),
        money(toCents(q.annualPremiumZar) + excess),
      ]);
    }
    return {
      note: "Applies after the first premium. Scenarios assume unchanged premiums and full damage excesses after day 90. No payout is assumed.",
      rows: [
        {
          name: q.plan,
          basis: "phone",
          primary: perMonth(toCents(q.monthlyPremiumZar)),
          insured: ["Original price", money(toCents(v.purchase))],
          annual: money(firstClaim.annual, "annual"),
          withClaim: money(firstClaim.withClaim),
          condition: q.finePrintCatch,
          source: {
            provider: q.provider,
            version: "Checked Dec 2026",
            url: plan.sourceUrl,
            condition: q.finePrintCatch,
          },
          facts,
        },
      ],
    };
  }
  const life = product === "life";
  const label = {
    car: "Car",
    building: "Building",
    contents: "Contents",
    life: "Life",
    phone: "Phone",
  }[product];
  const rows: CheckRow[] = [];
  const costs: ReturnType<typeof policyCost>[] = [];
  for (const key of v.compare === 1 ? ["A", "B"] : ["A"]) {
    const cover = v["cover" + key],
      excess = life ? 0 : v["excess" + key],
      annual = v["billing" + key] === 1;
    const cost = policyCost(v["premium" + key], annual, excess);
    costs.push(cost);
    const facts: CheckRow["facts"] = [
      [life ? "Life benefit" : "Cover amount", money(cover, "benefit")],
      ["Annual premium", money(cost.annual, "annual")],
    ];
    if (!life)
      facts.push(
        ["Excess for one claim", money(excess)],
        ["Year with one full excess", money(cost.withClaim)],
      );
    rows.push({
      name: label + " quote " + key,
      basis: product + (v.compare === 1 && v.coverA !== v.coverB ? key : "-quoted"),
      primary: perMonth(cost.monthly),
      insured: [life ? "Life benefit" : "Cover amount", money(cover, "benefit")],
      annual: money(cost.annual, "annual"),
      ...(!life && { withClaim: money(cost.withClaim) }),
      condition:
        (life
          ? "Check waiting periods, exclusions and premium increases. "
          : "One full excess of " +
            formatZar(toZar(excess)) +
            " assumed. Check additional excesses. ") +
        (annual
          ? "Billed annually. Monthly equivalent rounded."
          : "Assumes twelve unchanged payments."),
      facts,
    });
  }
  const notes: string[] = [];
  if (costs.length === 2) {
    if (v.coverA !== v.coverB)
      notes.push("Cover amounts differ. Check the benefits before comparing premiums.");
    else {
      const difference = (a: number, b: number, period: string) =>
        a === b
          ? "Both cost the same " + period + "."
          : "Quote " +
            (a < b ? "A" : "B") +
            " costs " +
            formatZar(toZar(Math.abs(a - b))) +
            " less " +
            period +
            ".";
      notes.push(difference(costs[0].annual, costs[1].annual, "in annual premiums"));
      if (!life)
        notes.push(difference(costs[0].withClaim, costs[1].withClaim, "with one full excess"));
    }
  }
  notes.push(
    life
      ? "Compare exclusions, waiting periods and future increases."
      : "Assumes unchanged premiums. No claim payout is estimated.",
  );
  return { rows, note: notes.join(" ") };
}
const calculators = {
  policy,
  mortgage,
  agreement,
  statement,
  residual: vehicle,
  settlements,
  benefit,
  plan,
};
/** Validation and conversion shared by editable fields and final calculations. */
export function parseQuoteField(field: Field, input = "") {
  if (field.options && !input) throw Error("Choose an option for " + field.label + ".");
  const raw = input.trim();
  const n = Number(raw.replaceAll(" ", "").replace(",", "."));
  if (
    !/^(?:\d+|\d{1,3}(?: \d{3})+)(?:[.,]\d{1,2})?$/.test(raw) ||
    (field.options !== undefined && String(n) !== raw) ||
    n < field.min ||
    n > field.max ||
    (field.integer && !Number.isInteger(n))
  ) {
    if (field.options) throw Error("Choose an option for " + field.label + ".");
    const display = field.label.endsWith("(R)") ? formatZar : String;
    if (!raw || n < field.min || n > field.max || !Number.isFinite(n))
      throw Error(
        "Enter " +
          (field.integer ? "a whole number " : "") +
          "from " +
          display(field.min) +
          " to " +
          display(field.max) +
          ".",
      );
    throw Error(
      field.integer ? "Enter a whole number." : "Use digits and up to two decimal places.",
    );
  }
  return field.integer || field.key === "rate" ? n : toCents(n);
}

export function checkQuote(kind: QuoteKind, entries: Entries, debts = 2): Check {
  if (!Number.isInteger(debts) || debts < 2 || debts > 12)
    throw Error("Compare two to twelve debts.");
  const values: Record<string, number> = {};
  for (const field of quoteFields(kind, debts, entries)) {
    values[field.key] = parseQuoteField(field, entries[field.key]);
  }
  return calculators[quoteProducts[kind].engine](values, debts);
}
