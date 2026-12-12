// Replays recorded tool results through the grounding check.
// Run with `pnpm check:grounding`. Zero dependencies, no model, no network.
import { describe, expect, it } from "vitest";

// Dynamic, because static imports are linked before the alias hooks run.
import { verifySpec } from "@/lib/verify/grounding";
import { buildSpecFromToolParts, resolveRenderedSpec } from "@/lib/deterministic-spec";
import { tools } from "@/lib/tools";

const MEDICAL_CALL = {
  type: "tool-searchMedicalPlans",
  output: {
    inputs: { mainMemberAge: 40, children: 1 },
    options: [
      {
        planId: "medihelp-medmove",
        scheme: "Medihelp",
        plan: "MedMove",
        tier: "hospital-only",
        monthlyPremiumZar: 2210,
        withinBudget: true,
        gpCoverPct: 81,
        admissionCoverPct: 100,
        highlight: "Lowest premium with full hospital cover.",
        finePrintCatch:
          "No day-to-day benefit: GP and specialist visits are paid in full by you, and day-clinic cover pays 70% of the scheme rate.",
      },
      {
        planId: "bonitas-bonstart-plus",
        scheme: "Bonitas",
        plan: "BonStart Plus",
        tier: "hospital-only",
        monthlyPremiumZar: 2650,
        withinBudget: true,
        gpCoverPct: 89,
        admissionCoverPct: 99,
        highlight: "Strong in-hospital cover with a lower monthly premium.",
        finePrintCatch:
          "Hospital-focused: R0 day-to-day benefit. GP and specialist visits are paid in full by you, and day-clinic cover pays 80% of the scheme rate.",
      },
      {
        planId: "discovery-essential-smart",
        scheme: "Discovery Health",
        plan: "Essential Smart",
        tier: "saver",
        monthlyPremiumZar: 2870,
        withinBudget: false,
        highlight: "Partial day-to-day cover with wellness-linked benefits.",
        finePrintCatch:
          "GP and specialist cover is partial, so the balance is yours. Wellness-linked benefits depend on engagement and the scheme's current rules.",
      },
    ],
    assumptions: ["Premiums are indicative 2025 rates for a main member aged 35-54."],
  },
};

const SIMULATE_CALL = {
  type: "tool-simulateOutOfPocket",
  output: {
    planId: "medihelp-medmove",
    plan: "Medihelp MedMove",
    scenario: "GP visit",
    typicalCostZar: 750,
    medicalAidPaysZar: 0,
    outOfPocketZar: 750,
    outOfPocketSharePct: 100,
    finePrintCatch:
      "No day-to-day benefit: GP and specialist visits are paid in full by you, and day-clinic cover pays 70% of the scheme rate.",
    coPaymentZar: 750,
    annualShortfallZar: 21200,
    caveat: "Simulation uses typical benchmark costs, not a quote for your specific treatment.",
  },
};

const YEAR_CALL = {
  type: "tool-planMedicalYear",
  output: {
    inputs: { mainMemberAge: 40, children: 1 },
    options: [
      {
        planId: "medihelp-medmove",
        scheme: "Medihelp",
        plan: "MedMove",
        tier: "hospital-only",
        monthlyPremiumZar: 2210,
        annualPremiumZar: 26520,
        annualShortfallZar: 21200,
        annualTotalZar: 47720,
        withinBudget: true,
        highlight: "Lowest premium with full hospital cover.",
        finePrintCatch: MEDICAL_CALL.output.options[0].finePrintCatch,
      },
      {
        planId: "bonitas-bonstart-plus",
        scheme: "Bonitas",
        plan: "BonStart Plus",
        tier: "hospital-only",
        monthlyPremiumZar: 2650,
        annualPremiumZar: 31800,
        annualShortfallZar: 24600,
        annualTotalZar: 56400,
        withinBudget: true,
        highlight: "Strong in-hospital cover with a lower monthly premium.",
        finePrintCatch: MEDICAL_CALL.output.options[1].finePrintCatch,
      },
    ],
    mix: { gpVisitsPerYear: 4, specialistVisitsPerYear: 2, chronicMonthlyZar: 1250 },
    assumptions: ["Twelve months of premiums plus out-of-pocket for a typical year of care."],
  },
};

const CREDIT_CALL = {
  type: "tool-calculateCreditOptions",
  output: {
    options: [
      {
        offerId: "fnb-personal-loan",
        lender: "FNB",
        product: "Personal Loan",
        monthlyTotalZar: 2500,
        finePrintCatch: "Rate depends on your credit profile.",
        balanceTrend: [
          { label: "Month 0", balanceZar: 50000 },
          { label: "Month 12", balanceZar: 30000 },
          { label: "Month 24", balanceZar: 0 },
        ],
      },
    ],
  },
};

const PARTS = [
  { type: "text", text: "Cheapest hospital plans for you and one child." },
  MEDICAL_CALL,
  SIMULATE_CALL,
  YEAR_CALL,
];

const CARDS = [
  {
    productId: "medihelp-medmove",
    category: "medical",
    provider: "Medihelp",
    name: "MedMove",
    monthlyZar: 2210,
    highlight: "Lowest premium with full hospital cover.",
    finePrintCatch: MEDICAL_CALL.output.options[0].finePrintCatch,
    rank: 1,
    badge: "Best match",
  },
  {
    productId: "bonitas-bonstart-plus",
    category: "medical",
    provider: "Bonitas",
    name: "BonStart Plus",
    monthlyZar: 2650,
    finePrintCatch: MEDICAL_CALL.output.options[1].finePrintCatch,
    rank: 2,
  },
  {
    productId: "discovery-essential-smart",
    category: "medical",
    provider: "Discovery Health",
    name: "Essential Smart",
    monthlyZar: 2870,
    finePrintCatch: MEDICAL_CALL.output.options[2].finePrintCatch,
    rank: 3,
  },
];

/** Builds a spec from card overrides, the way the route would assemble one. */
function build(cards = CARDS, extra = {}) {
  const patched = cards.map((card, i) => ({ ...CARDS[i], ...card }));

  return {
    root: "grid-1",
    elements: {
      "grid-1": {
        type: "SectionGrid",
        props: { title: "Medical aid", subtitle: "Cheapest first", columns: 3 },
        children: patched.map((_, i) => `card-${i}`),
      },
      ...Object.fromEntries(
        patched.map((props, i) => [`card-${i}`, { type: "MedicalAidCard", props }]),
      ),
      "grid-2": {
        type: "SectionGrid",
        props: { title: "What a GP visit costs on MedMove", columns: 1 },
        children: ["sim-1", "metric-1", "metric-2"],
      },
      "sim-1": {
        type: "ScenarioSimulatorCard",
        props: {
          plan: "Medihelp MedMove",
          scenario: "GP visit",
          typicalCostZar: 750,
          medicalAidPaysZar: 0,
          outOfPocketZar: 750,
          caveat: "Simulation uses typical benchmark costs.",
        },
      },
      "metric-1": {
        type: "MetricCard",
        props: { label: "Co-payment", value: "R750", hint: "Benchmark GP visit.", tone: "amber" },
      },
      "metric-2": {
        type: "MetricCard",
        props: {
          label: "Annual gap",
          value: "R21 200",
          hint: "Four GP visits, two specialist visits and chronic medication.",
        },
      },
      ...extra,
    },
  };
}

/** Builds an AnnualCostCard grid from the planMedicalYear fixture. */
function buildAnnual(overrides = []) {
  const cards = YEAR_CALL.output.options.map((row, index) => ({
    productId: row.planId,
    category: "medical",
    provider: row.scheme,
    name: row.plan,
    monthlyPremiumZar: row.monthlyPremiumZar,
    annualPremiumZar: row.annualPremiumZar,
    annualShortfallZar: row.annualShortfallZar,
    annualTotalZar: row.annualTotalZar,
    highlight: row.highlight,
    finePrintCatch: row.finePrintCatch,
    rank: index + 1,
    badge: index === 0 ? "Best annual total" : undefined,
    ...overrides[index],
  }));

  return {
    root: "annual-grid",
    elements: {
      "annual-grid": {
        type: "SectionGrid",
        props: { title: "Cost of a year", subtitle: "Cheapest annual total first", columns: 2 },
        children: cards.map((_, index) => `annual-${index}`),
      },
      ...Object.fromEntries(
        cards.map((props, index) => [`annual-${index}`, { type: "AnnualCostCard", props }]),
      ),
    },
  };
}

/** One card repeated over the state array, the shape the catalog prompt teaches the model. */
function repeatSpec(overrides = []) {
  const options = PARTS.filter((part) => part.type === "tool-searchMedicalPlans").flatMap(
    (part) => part.output.options,
  );

  return {
    root: "main",
    elements: {
      main: {
        type: "SectionGrid",
        props: {
          title: "Matching Plans",
          subtitle: "Sorted by monthly premium cheapest first",
          columns: 3,
        },
        repeat: { statePath: "/options", key: "productId" },
        children: ["card"],
      },
      card: {
        type: "MedicalAidCard",
        props: {
          productId: { $item: "planId" },
          category: "medical",
          provider: { $item: "scheme" },
          name: { $item: "plan" },
          monthlyZar: { $item: "monthlyPremiumZar" },
          highlight: { $item: "highlight" },
          finePrintCatch: { $item: "finePrintCatch" },
          rank: { $item: "rank" },
          badge: { $item: "badge" },
        },
      },
    },
    state: {
      options: options.map((row, index) => ({
        ...row,
        ...overrides[index],
        rank: index + 1,
        badge: index === 0 ? "Best match" : undefined,
      })),
    },
  };
}

const CASES = [
  {
    name: "grounded turn passes",
    spec: build(),
    expect: { ok: true, codes: [] },
  },
  {
    name: "price drifts from the rate table",
    spec: build([{ monthlyZar: 2190 }]),
    expect: { ok: false, codes: ["price_mismatch"] },
  },
  {
    name: "plan that no tool returned",
    spec: build([{ productId: "discovery-classic-saver", name: "Classic Saver" }]),
    expect: { ok: false, codes: ["unknown_product"] },
  },
  {
    name: "fine print softened",
    spec: build([
      {
        finePrintCatch:
          "No day-to-day benefit: GP and specialist visits are paid in full by you, and day-clinic cover pays 100% of the scheme rate.",
      },
    ]),
    expect: { ok: false, codes: ["fine_print_mismatch"] },
  },
  {
    name: "provider renamed",
    spec: build([{ provider: "Discovery" }]),
    expect: { ok: false, codes: ["provider_mismatch"] },
  },
  {
    name: "metric invents a number",
    spec: {
      ...build(),
      elements: {
        ...build().elements,
        "metric-1": { type: "MetricCard", props: { label: "Co-payment", value: "R999" } },
      },
    },
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "cards out of order",
    spec: (() => {
      const spec = build();
      spec.elements["grid-1"].children = ["card-1", "card-0", "card-2"];
      return spec;
    })(),
    expect: { ok: true, codes: ["unsorted_grid"] },
  },
  {
    name: "badge on the wrong card",
    spec: build([{ rank: 2 }, { rank: 1, badge: "Best match" }, { rank: 3 }]),
    // Both swapped cards carry a wrong rank now that every rank is checked
    // against its price position, so the mismatch is reported for each.
    expect: { ok: false, codes: ["rank_mismatch", "rank_mismatch"] },
  },
  {
    name: "annual cost card passes",
    spec: buildAnnual(),
    expect: { ok: true, codes: [] },
  },
  {
    name: "annual total does not add up",
    // 31800 is real, but it is Bonitas's premium, not MedMove's annual total.
    spec: buildAnnual([{ annualTotalZar: 31800 }]),
    expect: { ok: false, codes: ["arithmetic_mismatch"] },
  },
  {
    name: "annual grid out of order",
    spec: (() => {
      const spec = buildAnnual();
      spec.elements["annual-grid"].children = ["annual-1", "annual-0"];
      return spec;
    })(),
    expect: { ok: true, codes: ["unsorted_grid"] },
  },
  {
    name: "a repeated list is traced item by item",
    spec: repeatSpec(),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a repeated list cannot invent a price",
    spec: repeatSpec([{ monthlyPremiumZar: 2190 }]),
    expect: { ok: false, codes: ["price_mismatch"] },
  },
  {
    name: "a repeat over data the rate table cannot read",
    spec: {
      root: "main",
      elements: {
        main: {
          type: "SectionGrid",
          props: { title: "Matching Plans", columns: 3 },
          repeat: { statePath: "/options", key: "productId" },
          children: ["card"],
        },
        card: {
          type: "MedicalAidCard",
          props: { productId: { $item: "productId" }, monthlyZar: { $item: "monthlyZar" } },
        },
      },
    },
    expect: { ok: false, codes: ["untraceable_layout"] },
  },
  {
    name: "a card cannot relabel the rate table",
    // The figures are real; only the table the card claims to come from is wrong.
    spec: build([{ category: "credit" }]),
    expect: { ok: false, codes: ["category_mismatch"] },
  },
  {
    name: "a repeat wider than the check reads is refused",
    // 10 000 cards, all real rows: the check reads a bounded prefix and refuses the rest
    // instead of expanding the whole list. Cards past the ceiling are on screen unchecked,
    // so the turn is an error and nothing in it can lock.
    spec: (() => {
      const spec = repeatSpec();
      const base = spec.state.options;
      const sorted = [...base].sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar);
      spec.state.options = Array.from({ length: 10_000 }, (_, index) => ({
        ...sorted[index % sorted.length],
        rank: 1,
      }));
      return spec;
    })(),
    expect: { ok: false, codes: ["unsorted_grid", "untraceable_layout"] },
  },
  {
    name: "a conditional card is still traced",
    // `visible` decides whether a card is shown, not what its figures are, so a state-bound
    // visibility must not mark the card untraceable and block every lock in the turn.
    spec: (() => {
      const spec = build();
      spec.elements["card-0"].props.visible = { $state: "/showCare" };
      spec.state = { showCare: true };
      return spec;
    })(),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a metric cannot quote the model's own input back as evidence",
    // The echoed `inputs` of a tool call are arguments the model sent, not figures a
    // rate table returned. R12 345 exists only as an input, so showing it must fail.
    spec: (() => {
      const spec = build();
      spec.elements["metric-1"] = {
        type: "MetricCard",
        props: { label: "Budget", value: "R12 345" },
      };
      return spec;
    })(),
    parts: [
      ...PARTS,
      {
        type: "tool-searchMedicalPlans",
        output: { inputs: { monthlyBudgetZar: 12_345 }, options: [] },
      },
    ],
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "a scenario cannot borrow another row's number",
    // 0 is a real figure in this turn (the scheme pays nothing), so a global membership
    // check would pass. The matched simulation row says you pay 750, so this must fail.
    spec: (() => {
      const spec = build();
      spec.elements["sim-1"].props = { ...spec.elements["sim-1"].props, outOfPocketZar: 0 };
      return spec;
    })(),
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "prose may repeat a rate-table figure",
    spec: build(),
    parts: [...PARTS, { type: "text", text: "MedMove is R2 210 a month." }],
    expect: { ok: true, codes: [] },
  },
  {
    name: "prose cannot invent a rand amount",
    // A warning, not an error: the answer stays readable and lockable, but the
    // unchecked sentence is named in the verification notes.
    spec: build(),
    parts: [...PARTS, { type: "text", text: "It works out to about R9 999 a month." }],
    expect: { ok: true, codes: ["untraced_prose"] },
  },
  {
    name: "a conversational answer is not checked against a table it never read",
    spec: null,
    parts: [{ type: "text", text: "A GP visit is around R750, but that is a ballpark." }],
    expect: { ok: true, codes: [] },
  },
  {
    name: "prose with no tool calls",
    spec: null,
    parts: [{ type: "text", text: "Tell me your age and I will compare." }],
    expect: { ok: true, codes: [] },
  },
  {
    name: "a typed metric amount is traced as a number",
    spec: (() => {
      const spec = build();
      spec.elements["metric-1"].props = {
        label: "Co-payment",
        value: "R750",
        amountZar: 750,
        cadence: "once",
      };
      return spec;
    })(),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a typed metric amount cannot drift from the table",
    spec: (() => {
      const spec = build();
      spec.elements["metric-1"].props = {
        label: "Co-payment",
        value: "R750",
        amountZar: 749,
        cadence: "once",
      };
      return spec;
    })(),
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "structured cover attributes pass when copied",
    spec: build([
      { gpCoverPct: 81, admissionCoverPct: 100, tier: "hospital-only", withinBudget: true },
    ]),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a structured attribute cannot drift",
    spec: build([{ gpCoverPct: 0 }]),
    expect: { ok: false, codes: ["attribute_mismatch"] },
  },
  {
    name: "an attribute the row does not carry cannot be shown",
    spec: build([{ excessZar: 2500 }]),
    expect: { ok: false, codes: ["attribute_mismatch"] },
  },
  {
    name: "a caveat copied from the tool passes",
    spec: build(CARDS, {
      caveats: {
        type: "CaveatsCard",
        props: { items: [MEDICAL_CALL.output.assumptions[0]] },
      },
    }),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a caveat the tool never returned is refused",
    spec: build(CARDS, {
      caveats: {
        type: "CaveatsCard",
        props: { items: ["Premiums are guaranteed for life."] },
      },
    }),
    expect: { ok: false, codes: ["untraced_caveat"] },
  },
  {
    name: "a comparison table over priced rows passes",
    spec: build(CARDS, {
      compare: {
        type: "CompareTableCard",
        props: {
          category: "medical",
          productIds: ["medihelp-medmove", "bonitas-bonstart-plus"],
        },
      },
    }),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a comparison table cannot enter rows from another table",
    spec: build(CARDS, {
      compare: {
        type: "CompareTableCard",
        props: {
          category: "credit",
          productIds: ["medihelp-medmove", "bonitas-bonstart-plus"],
        },
      },
    }),
    expect: { ok: false, codes: ["compare_product_mismatch", "compare_product_mismatch"] },
  },
  {
    name: "a comparison table needs two different offers",
    spec: build(CARDS, {
      compare: {
        type: "CompareTableCard",
        props: { category: "medical", productIds: ["medihelp-medmove"] },
      },
    }),
    expect: { ok: false, codes: ["compare_product_mismatch"] },
  },
  {
    name: "a refine prompt without figures passes",
    spec: build(CARDS, {
      refine: {
        type: "RefineButton",
        props: {
          label: "What would a GP visit cost?",
          promptText: "What would a GP visit cost out of pocket on Medihelp MedMove?",
        },
      },
    }),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a chart over returned points passes",
    spec: build(CARDS, {
      chart: {
        type: "ChartCard",
        props: {
          title: "Balance over time",
          points: [
            { label: "Month 0", valueZar: 50000 },
            { label: "Month 12", valueZar: 30000 },
          ],
        },
      },
    }),
    parts: [...PARTS, CREDIT_CALL],
    expect: { ok: true, codes: [] },
  },
  {
    name: "a chart cannot invent a point",
    spec: build(CARDS, {
      chart: {
        type: "ChartCard",
        props: {
          points: [
            { label: "Month 0", valueZar: 50000 },
            { label: "Month 12", valueZar: 9999 },
          ],
        },
      },
    }),
    parts: [...PARTS, CREDIT_CALL],
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "a chart cannot invent its labels",
    spec: build(CARDS, {
      chart: {
        type: "ChartCard",
        props: {
          points: [
            { label: "Year 2099", valueZar: 50000 },
            { label: "Judgement day", valueZar: 30000 },
          ],
        },
      },
    }),
    parts: [...PARTS, CREDIT_CALL],
    expect: { ok: false, codes: ["untraced_figure", "untraced_figure"] },
  },
  {
    name: "a chart needs at least two points",
    spec: build(CARDS, {
      chart: {
        type: "ChartCard",
        props: { points: [{ label: "Month 0", valueZar: 50000 }] },
      },
    }),
    parts: [...PARTS, CREDIT_CALL],
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "a highlight cannot rewrite the row's own highlight",
    spec: build([{ highlight: "Save R999 a month with MedMove!" }]),
    expect: { ok: false, codes: ["attribute_mismatch"] },
  },
  {
    name: "a budget flag cannot be shown when no budget was given",
    spec: build([{ withinBudget: true }]),
    parts: [
      { type: "text", text: "Cheapest hospital plans for you and one child." },
      {
        type: "tool-searchMedicalPlans",
        output: {
          inputs: { children: 1 },
          options: MEDICAL_CALL.output.options.map((row) => {
            const copy = { ...row };
            delete copy.withinBudget;
            return copy;
          }),
          assumptions: [],
        },
      },
      SIMULATE_CALL,
    ],
    expect: { ok: false, codes: ["attribute_mismatch"] },
  },
  {
    name: "a section title cannot invent a figure",
    spec: (() => {
      const spec = build();
      spec.elements["grid-1"].props.title = "Plans from R8 888 a month";
      return spec;
    })(),
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "a metric hint cannot invent a figure",
    spec: (() => {
      const spec = build();
      spec.elements["metric-1"].props.hint = "Was R7 777 last year.";
      return spec;
    })(),
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "an unavailable card cannot invent a figure",
    spec: build(CARDS, {
      unavailable: {
        type: "UnavailableCard",
        props: { title: "Nope", reason: "Plans cost R6 666 here." },
      },
    }),
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    name: "a server-built spec verifies from tool results alone",
    spec: buildSpecFromToolParts(PARTS),
    parts: PARTS,
    expect: { ok: true, codes: [] },
  },
  {
    name: "a server-built home loan spec with chart verifies",
    spec: buildSpecFromToolParts([
      {
        type: "tool-calculateHomeLoanOptions",
        output: await tools.calculateHomeLoanOptions.execute(
          { principalZar: 2000000, termMonths: 240 },
          {},
        ),
      },
    ]),
    parts: [
      {
        type: "tool-calculateHomeLoanOptions",
        output: await tools.calculateHomeLoanOptions.execute(
          { principalZar: 2000000, termMonths: 240 },
          {},
        ),
      },
    ],
    expect: { ok: true, codes: [] },
  },
  {
    name: "a server-built credit card limit spec verifies from tool results alone",
    spec: buildSpecFromToolParts([
      {
        type: "tool-searchCreditCards",
        output: await tools.searchCreditCards.execute({ desiredLimitZar: 5000 }, {}),
      },
    ]),
    parts: [
      {
        type: "tool-searchCreditCards",
        output: await tools.searchCreditCards.execute({ desiredLimitZar: 5000 }, {}),
      },
    ],
    expect: { ok: true, codes: [] },
  },
  {
    // The builder copies the row's quantified impact (the once-off initiation
    // fee) onto the loan card; grounding checks it against the same row field.
    name: "a server-built personal loan spec verifies its wired impact",
    spec: buildSpecFromToolParts([
      {
        type: "tool-calculateCreditOptions",
        output: await tools.calculateCreditOptions.execute(
          { principalZar: 50000, termMonths: 36 },
          {},
        ),
      },
    ]),
    parts: [
      {
        type: "tool-calculateCreditOptions",
        output: await tools.calculateCreditOptions.execute(
          { principalZar: 50000, termMonths: 36 },
          {},
        ),
      },
    ],
    expect: { ok: true, codes: [] },
  },
  {
    // Year call first (2 children), monthly call second (0): under
    // first-row-wins the monthly cards were checked against the year's
    // higher premiums and every one failed price_mismatch.
    name: "one turn pricing the same plan twice verifies against both calls",
    spec: buildSpecFromToolParts([
      {
        type: "tool-planMedicalYear",
        output: await tools.planMedicalYear.execute({ children: 2 }, {}),
      },
      {
        type: "tool-searchMedicalPlans",
        output: await tools.searchMedicalPlans.execute({ children: 0 }, {}),
      },
    ]),
    parts: [
      {
        type: "tool-planMedicalYear",
        output: await tools.planMedicalYear.execute({ children: 2 }, {}),
      },
      {
        type: "tool-searchMedicalPlans",
        output: await tools.searchMedicalPlans.execute({ children: 0 }, {}),
      },
    ],
    expect: { ok: true, codes: [] },
  },
  {
    name: "the builder skips a broken row instead of zero-filling it",
    spec: buildSpecFromToolParts([
      {
        type: "tool-searchMedicalPlans",
        output: {
          options: [
            {
              planId: "medihelp-medmove",
              scheme: "Medihelp",
              plan: "MedMove",
              monthlyPremiumZar: 2210,
              finePrintCatch: "GP visits are paid in full by you.",
            },
            {
              planId: "broken-row",
              scheme: "Broken",
              plan: "Row",
              // no monthlyPremiumZar: a zero-filled card would fail grounding
              finePrintCatch: "Missing its price.",
            },
          ],
        },
      },
    ]),
    parts: [
      {
        type: "tool-searchMedicalPlans",
        output: {
          options: [
            {
              planId: "medihelp-medmove",
              scheme: "Medihelp",
              plan: "MedMove",
              monthlyPremiumZar: 2210,
              finePrintCatch: "GP visits are paid in full by you.",
            },
            {
              planId: "broken-row",
              scheme: "Broken",
              plan: "Row",
              finePrintCatch: "Missing its price.",
            },
          ],
        },
      },
    ],
    expect: { ok: true, codes: [] },
  },
  {
    name: "builder primacy replaces a wrong model price, keeps a valid compare table",
    spec: resolveRenderedSpec(
      build([{ monthlyZar: 2190 }], {
        compare: {
          type: "CompareTableCard",
          props: {
            category: "medical",
            productIds: ["medihelp-medmove", "bonitas-bonstart-plus"],
          },
        },
      }),
      PARTS,
    ),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a grafted title with an invented figure is dropped, not shown",
    spec: resolveRenderedSpec(
      (() => {
        const spec = build();
        spec.elements["grid-1"].props.title = "Plans from R8 888 a month";
        return spec;
      })(),
      PARTS,
    ),
    expect: { ok: true, codes: [] },
  },
  {
    name: "a refine prompt cannot invent a figure",
    spec: build(CARDS, {
      refine: {
        type: "RefineButton",
        props: {
          label: "Cheaper plans",
          promptText: "Show me plans under R999 a month.",
        },
      },
    }),
    expect: { ok: false, codes: ["untraced_figure"] },
  },
  {
    // The renderer resolves $template against spec state; the checker resolves it the same
    // way and then compares — a templated fake price is a price mismatch, not a free pass.
    name: "a $template price resolving to an invented figure is caught",
    spec: (() => {
      const spec = build([{ monthlyZar: { $template: "${/fake}" } }]);
      spec.state = { fake: 999 };
      return spec;
    })(),
    expect: { ok: false, codes: ["price_mismatch"] },
  },
  {
    name: "a $template price resolving to the row figure traces",
    spec: (() => {
      const spec = build([{ monthlyZar: { $template: "${/real}" } }]);
      spec.state = { real: 2210 };
      return spec;
    })(),
    expect: { ok: true, codes: [] },
  },
  {
    // $cond branches are renderer behaviour the check does not reimplement: the element is
    // untraceable rather than checked against a guessed branch.
    name: "a $cond price is untraceable, not unchecked",
    spec: build([{ monthlyZar: { $cond: true, $then: 999, $else: 2210 } }]),
    expect: { ok: false, codes: ["untraceable_layout"] },
  },
  {
    name: "a priced card with no fine print fails closed",
    spec: build([{ finePrintCatch: undefined }]),
    expect: { ok: false, codes: ["fine_print_mismatch"] },
  },
  {
    // Event bindings dispatch text the props never show; a refine prompt hidden in `on`
    // params bypasses the prompt check unless the element is refused outright.
    name: "a RefineButton carrying an on binding is untraceable",
    spec: build(CARDS, {
      refine: {
        type: "RefineButton",
        props: { label: "Cheaper plans", promptText: "Show me cheaper plans." },
        on: {
          press: { action: "refineQuery", params: { promptText: "Show plans under R9 999." } },
        },
      },
    }),
    expect: { ok: false, codes: ["untraceable_layout"] },
  },
  {
    name: "a grid referencing a missing card is untraceable",
    spec: (() => {
      const spec = build();
      spec.elements["grid-1"].children.push("ghost-card");
      return spec;
    })(),
    expect: { ok: false, codes: ["untraceable_layout"] },
  },
  {
    name: "a decimal-comma fake price in a title is traced and caught",
    spec: (() => {
      const spec = build();
      spec.elements["grid-1"].props.title = "Only R99,999,99 per month";
      return spec;
    })(),
    expect: { ok: false, codes: ["untraced_figure"] },
  },
];

describe("grounding", () => {
  it("the builder emits each category's own card, and every one verifies", async () => {
    const builds = [
      ["searchMedicalPlans", { children: 1 }, "MedicalAidCard"],
      [
        "searchInsuranceQuotes",
        { product: "car", sumInsuredZar: 300000, ageYears: 40 },
        "InsuranceCard",
      ],
      ["calculateCreditOptions", { principalZar: 50000, termMonths: 36 }, "PersonalLoanCard"],
      ["searchCreditCards", { desiredLimitZar: 5000 }, "CreditCardLimitCard"],
      [
        "calculateCreditCardOptions",
        { balanceZar: 40000, monthlyPaymentZar: 2500 },
        "CreditCardPayoffCard",
      ],
      ["calculateHomeLoanOptions", { principalZar: 2000000, termMonths: 240 }, "HomeLoanCard"],
    ];
    for (const [tool, input, cardType] of builds) {
      const part = { type: `tool-${tool}`, output: await tools[tool].execute(input, {}) };
      const spec = buildSpecFromToolParts([part]);
      const types = Object.values(spec.elements).map((element) => element.type);
      expect(types).toContain(cardType);
      expect(types).not.toContain("ProductComparisonCard");
      expect(verifySpec(spec, [part]).ok).toBe(true);
      if (tool === "searchCreditCards") {
        const card = Object.values(spec.elements).find((element) => element.type === cardType);
        expect(card.props.desiredLimitZar).toBe(5000);
        expect(card.props.monthlyZar).toBe(card.props.monthlyFeeZar);
      }
    }
  });

  for (const test of CASES) {
    it(test.name, () => {
      const report = verifySpec(test.spec, test.parts ?? PARTS);
      const codes = [...report.errors, ...report.warnings].map((finding) => finding.code).sort();
      expect(report.ok).toBe(test.expect.ok);
      expect(codes).toEqual([...test.expect.codes].sort());
    });
  }
});
