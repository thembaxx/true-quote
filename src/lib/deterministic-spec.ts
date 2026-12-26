import type { Spec } from "@json-render/core";
import { verifySpec, type CheckPart } from "@/lib/verify/grounding";
import { BUILDER_ATTRIBUTE_KEYS } from "@/lib/verify/fields";

/**
 * Server-built specs, with primacy: for a finished priced turn the built
 * spec is the answer of record. The model's own composition is used only
 * where the builder has nothing (prose, intake, refusals). Model extras the
 * builder does not produce — a comparison table, a media card, refine
 * buttons — and its section titles are grafted onto the built spec when the
 * grafted whole still verifies; otherwise they are dropped, never shown
 * unverified. Every prop in the built spec is copied from a tool row, so it
 * passes grounding by construction and locks on the same evidence. Pure
 * apart from the verifier, so it runs identically in the browser render
 * path and in the server journal check.
 */

type Element = { type: string; props: Record<string, unknown>; children?: string[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const str = (row: Record<string, unknown>, key: string): string =>
  typeof row[key] === "string" ? (row[key] as string) : "";

const num = (row: Record<string, unknown>, key: string): number | undefined =>
  typeof row[key] === "number" && Number.isFinite(row[key] as number)
    ? (row[key] as number)
    : undefined;

const bool = (row: Record<string, unknown>, key: string): boolean | undefined =>
  typeof row[key] === "boolean" ? (row[key] as boolean) : undefined;

function putNum(props: Record<string, unknown>, row: Record<string, unknown>, key: string) {
  const value = num(row, key);
  if (value !== undefined) props[key] = value;
}

function putBool(props: Record<string, unknown>, row: Record<string, unknown>, key: string) {
  const value = bool(row, key);
  if (value !== undefined) props[key] = value;
}

function putStr(props: Record<string, unknown>, row: Record<string, unknown>, key: string) {
  const value = str(row, key);
  if (value) props[key] = value;
}

const TIERS = new Set(["hospital-only", "saver", "comprehensive"]);

function medicalExtras(props: Record<string, unknown>, row: Record<string, unknown>) {
  putBool(props, row, "withinBudget");
  const tier = str(row, "tier");
  if (TIERS.has(tier)) props.tier = tier;
  for (const key of BUILDER_ATTRIBUTE_KEYS.medical) putNum(props, row, key);
  putStr(props, row, "impactLabel");
  const dayToDay = str(row, "dayToDayNote");
  if (dayToDay) props.dayToDayNote = dayToDay;
  const waiting = str(row, "waitingPeriodNote");
  if (waiting) props.waitingPeriodNote = waiting;
}

/**
 * A row the builder can render honestly: every field a card needs is really
 * there. Rows missing one are skipped, never zero-filled — a fabricated
 * R0 would fail verification and take the valid rows down with it.
 */
function usableOffer(
  row: Record<string, unknown>,
  idKey: string,
  providerKey: string,
  nameKey: string,
  monthlyKey: string,
): boolean {
  return (
    str(row, idKey) !== "" &&
    str(row, providerKey) !== "" &&
    str(row, nameKey) !== "" &&
    num(row, monthlyKey) !== undefined &&
    typeof row.finePrintCatch === "string"
  );
}

function rowsOf(output: unknown, listKeys: string[]): Record<string, unknown>[] {
  if (!isRecord(output)) return [];
  for (const key of listKeys) {
    const rows = output[key];
    if (Array.isArray(rows)) return rows.filter(isRecord);
  }
  return [];
}

function sortedBy(rows: Record<string, unknown>[], key: string): Record<string, unknown>[] {
  return [...rows].sort((a, b) => (num(a, key) ?? 0) - (num(b, key) ?? 0));
}

interface Builder {
  elements: Record<string, Element>;
  counter: number;
}

function nextId(builder: Builder, prefix: string): string {
  builder.counter += 1;
  return `${prefix}-${builder.counter}`;
}

function section(builder: Builder, title: string, cardIds: string[], subtitle?: string): string {
  const id = nextId(builder, "section");
  const props: Record<string, unknown> = {
    title,
    columns: Math.min(Math.max(cardIds.length, 1), 3),
  };
  if (subtitle) props.subtitle = subtitle;
  builder.elements[id] = {
    type: "SectionGrid",
    props,
    children: cardIds,
  };
  return id;
}

function offerCard(builder: Builder, props: Record<string, unknown>, type: string): string {
  const id = nextId(builder, "card");
  builder.elements[id] = { type, props };
  return id;
}

function baseOfferProps(
  row: Record<string, unknown>,
  ids: { id: string; provider: string; name: string; monthly: number },
  category: string,
  rank: number,
): Record<string, unknown> {
  const props: Record<string, unknown> = {
    productId: ids.id,
    category,
    provider: ids.provider,
    name: ids.name,
    monthlyZar: ids.monthly,
    finePrintCatch: str(row, "finePrintCatch"),
    rank,
  };
  const highlight = str(row, "highlight");
  if (highlight) props.highlight = highlight;
  putBool(props, row, "withinBudget");
  return props;
}

function chartFor(
  builder: Builder,
  provider: string,
  name: string,
  trend: unknown,
  comparison?: { trend: unknown; label: string },
): string | null {
  if (!Array.isArray(trend) || trend.length < 3) return null;
  const points = trend.filter(isRecord);
  if (points.length < 3) return null;
  const stride = Math.max(1, Math.ceil(points.length / 36));
  const pickedIndexes = points.map((_, index) => index).filter((index) => index % stride === 0);
  if (pickedIndexes[pickedIndexes.length - 1] !== points.length - 1) {
    pickedIndexes.push(points.length - 1);
  }
  const toPoints = (rows: Record<string, unknown>[]) =>
    pickedIndexes
      .map((index) => rows[index])
      .filter((point): point is Record<string, unknown> => point !== undefined)
      .map((point) => ({ label: str(point, "label"), valueZar: num(point, "balanceZar") }))
      .filter((point) => point.label && point.valueZar !== undefined);
  const chartPoints = toPoints(points);
  if (chartPoints.length < 2) return null;
  const props: Record<string, unknown> = {
    title: `${provider} ${name} balance`,
    seriesLabel: "Outstanding balance",
    points: chartPoints,
  };
  if (comparison && Array.isArray(comparison.trend)) {
    const comparisonPoints = toPoints(comparison.trend.filter(isRecord));
    if (comparisonPoints.length >= 2) {
      props.comparisonPoints = comparisonPoints;
      props.comparisonLabel = comparison.label;
    }
  }
  const id = nextId(builder, "chart");
  builder.elements[id] = { type: "ChartCard", props };
  return id;
}

function caveatsFor(builder: Builder, parts: readonly CheckPart[]): string | null {
  for (const part of parts) {
    if (!part.type.startsWith("tool-")) continue;
    const output = (part.output ?? part.result) as unknown;
    if (!isRecord(output)) continue;
    const items: string[] = [];
    for (const key of ["assumptions", "caveats"]) {
      const list = output[key];
      if (Array.isArray(list)) {
        for (const entry of list) {
          if (typeof entry === "string" && entry.trim()) items.push(entry);
        }
      }
    }
    if (items.length === 0) continue;
    const id = nextId(builder, "caveats");
    builder.elements[id] = {
      type: "CaveatsCard",
      props: { items: items.slice(0, 6) },
    };
    return id;
  }
  return null;
}

/**
 * A priced ask whose tool returned no usable plans: one UnavailableCard naming
 * the gap and the supported insurance types, so the person is told what to ask
 * next instead of seeing an empty grid or nothing. No figures — the card
 * copies none from the tool output.
 */
function noMatchesSection(builder: Builder, output: unknown): string {
  // The tool result wraps its inputs under `inputs`; the product names the gap.
  const inner = isRecord(output) && isRecord(output.inputs) ? output.inputs : output;
  const product = isRecord(inner) ? str(inner, "product") : "";
  const id = nextId(builder, "section");
  const cardId = nextId(builder, "unavailable");
  builder.elements[cardId] = {
    type: "UnavailableCard",
    props: {
      title: "No plans matched that search",
      reason: product
        ? `No plan in the tables covers ${product} at those details.`
        : "No plan in the tables matched those details.",
      canStill:
        "We can compare car, home/building, contents, life and phone/gadget insurance. Try one of those, or change the amount, age or provider.",
      nextStep: "Tell me a type and amount and I will compare it.",
    },
  };
  builder.elements[id] = {
    type: "SectionGrid",
    props: { title: "No results", columns: 1 },
    children: [cardId],
  };
  return id;
}

/**
 * Builds a complete spec from one turn's tool results, or null when the turn
 * priced nothing the builder knows. Sections follow tool order; cards are
 * cheapest-first on the figure the card heroes.
 */
export function buildSpecFromToolParts(parts: readonly CheckPart[]): Spec | null {
  const builder: Builder = { elements: {}, counter: 0 };
  const sectionIds: string[] = [];
  let chartId: string | null = null;

  const metric = (
    label: string,
    amountZar: number | undefined,
    cadence: "month" | "year" | "term" | "once",
    valueText: string,
    hint?: string,
  ): string => {
    const id = nextId(builder, "metric");
    const props: Record<string, unknown> = { label, value: valueText, cadence };
    if (amountZar !== undefined) props.amountZar = amountZar;
    if (hint) props.hint = hint;
    builder.elements[id] = { type: "MetricCard", props };
    return id;
  };

  for (const part of parts) {
    if (!part.type.startsWith("tool-")) continue;
    const tool = part.type.slice("tool-".length);
    const output = (part.output ?? part.result) as unknown;
    if (!isRecord(output)) continue;

    if (tool === "searchMedicalPlans") {
      const rows = sortedBy(
        rowsOf(output, ["options"]).filter((row) =>
          usableOffer(row, "planId", "scheme", "plan", "monthlyPremiumZar"),
        ),
        "monthlyPremiumZar",
      );
      if (rows.length === 0) continue;
      const ids = rows.map((row, index) => {
        const props = baseOfferProps(
          row,
          {
            id: str(row, "planId"),
            provider: str(row, "scheme"),
            name: str(row, "plan"),
            monthly: num(row, "monthlyPremiumZar") ?? 0,
          },
          "medical",
          index + 1,
        );
        medicalExtras(props, row);
        return offerCard(builder, props, "MedicalAidCard");
      });
      sectionIds.push(section(builder, "Medical aid options", ids));
    } else if (tool === "searchInsuranceQuotes") {
      const rows = sortedBy(
        rowsOf(output, ["quotes"]).filter((row) =>
          usableOffer(row, "planId", "provider", "plan", "monthlyPremiumZar"),
        ),
        "monthlyPremiumZar",
      );
      if (rows.length === 0) {
        // A priced ask that matched nothing is not an empty grid and not a
        // silent skip: name the gap and the supported types so the person can
        // re-ask. No figures — the card copies none from the tool.
        sectionIds.push(noMatchesSection(builder, output));
        continue;
      }
      const ids = rows.map((row, index) => {
        const props = baseOfferProps(
          row,
          {
            id: str(row, "planId"),
            provider: str(row, "provider"),
            name: str(row, "plan"),
            monthly: num(row, "monthlyPremiumZar") ?? 0,
          },
          "insurance",
          index + 1,
        );
        for (const key of BUILDER_ATTRIBUTE_KEYS.insurance) putNum(props, row, key);
        return offerCard(builder, props, "InsuranceCard");
      });
      sectionIds.push(section(builder, "Insurance options", ids));
    } else if (tool === "calculateCreditOptions") {
      // Ranked by total cost of credit, the same order the engine and the
      // summary use — monthly instalment order crowned a loan that cost
      // more over the term whenever initiation fees differed.
      const rows = sortedBy(
        rowsOf(output, ["options"]).filter((row) =>
          usableOffer(row, "offerId", "lender", "product", "monthlyTotalZar"),
        ),
        "totalCostZar",
      );
      if (rows.length === 0) continue;
      const ids = rows.map((row, index) => {
        const props = baseOfferProps(
          row,
          {
            id: str(row, "offerId"),
            provider: str(row, "lender"),
            name: str(row, "product"),
            monthly: num(row, "monthlyTotalZar") ?? 0,
          },
          "credit",
          index + 1,
        );
        for (const key of BUILDER_ATTRIBUTE_KEYS.credit) {
          putNum(props, row, key);
        }
        putStr(props, row, "impactLabel");
        return offerCard(builder, props, "PersonalLoanCard");
      });
      sectionIds.push(section(builder, "Personal loan options", ids));
      chartId ??= chartFor(
        builder,
        str(rows[0], "lender"),
        str(rows[0], "product"),
        rows[0].balanceTrend,
      );
    } else if (tool === "searchCreditCards") {
      // Ranked by account fee a month, the one certain monthly cost of
      // holding the card; the interest rate rides along as an attribute
      // because what the holder spends is unknown.
      const rows = sortedBy(
        rowsOf(output, ["options"]).filter((row) =>
          usableOffer(row, "offerId", "lender", "product", "monthlyFeeZar"),
        ),
        "monthlyFeeZar",
      );
      if (rows.length === 0) continue;
      const ids = rows.map((row, index) => {
        const props = baseOfferProps(
          row,
          {
            id: str(row, "offerId"),
            provider: str(row, "lender"),
            name: str(row, "product"),
            monthly: num(row, "monthlyFeeZar") ?? 0,
          },
          "credit",
          index + 1,
        );
        for (const key of BUILDER_ATTRIBUTE_KEYS.creditCardLimit) {
          putNum(props, row, key);
        }
        // The wanted limit is a top-level result figure, not a row field:
        // it marks the range bar, and the section title already carries it.
        putNum(props, output, "desiredLimitZar");
        return offerCard(builder, props, "CreditCardLimitCard");
      });
      const wanted = num(output, "desiredLimitZar");
      sectionIds.push(
        section(
          builder,
          wanted !== undefined ? `Credit cards for a R${Math.round(wanted)} limit` : "Credit cards",
          ids,
          "Cheapest account fee first. Interest applies to amounts you spend, not to the limit itself.",
        ),
      );
    } else if (tool === "calculateCreditCardOptions") {
      const rows = sortedBy(
        rowsOf(output, ["options"]).filter((row) =>
          usableOffer(row, "offerId", "lender", "product", "monthlyPaymentZar"),
        ),
        "totalCostZar",
      );
      if (rows.length === 0) continue;
      const ids = rows.map((row, index) => {
        const props = baseOfferProps(
          row,
          {
            id: str(row, "offerId"),
            provider: str(row, "lender"),
            name: str(row, "product"),
            monthly: num(row, "monthlyPaymentZar") ?? 0,
          },
          "credit",
          index + 1,
        );
        for (const key of BUILDER_ATTRIBUTE_KEYS.creditCard) {
          putNum(props, row, key);
        }
        return offerCard(builder, props, "CreditCardPayoffCard");
      });
      sectionIds.push(section(builder, "Credit card payoff", ids));
      chartId ??= chartFor(
        builder,
        str(rows[0], "lender"),
        str(rows[0], "product"),
        rows[0].balanceTrend,
      );
    } else if (tool === "calculateHomeLoanOptions") {
      const rows = sortedBy(
        rowsOf(output, ["options"]).filter((row) =>
          usableOffer(row, "offerId", "lender", "product", "monthlyTotalZar"),
        ),
        "monthlyTotalZar",
      );
      if (rows.length === 0) continue;
      const ids = rows.map((row, index) => {
        const props = baseOfferProps(
          row,
          {
            id: str(row, "offerId"),
            provider: str(row, "lender"),
            name: str(row, "product"),
            monthly: num(row, "monthlyTotalZar") ?? 0,
          },
          "credit",
          index + 1,
        );
        for (const key of BUILDER_ATTRIBUTE_KEYS.homeLoan) {
          putNum(props, row, key);
        }
        return offerCard(builder, props, "HomeLoanCard");
      });
      sectionIds.push(section(builder, "Home loan options", ids));
      chartId ??= chartFor(
        builder,
        str(rows[0], "lender"),
        str(rows[0], "product"),
        rows[0].balanceTrend,
        {
          trend: rows[0].balanceTrendRateUp,
          label: "If the rate rises 2%",
        },
      );
    } else if (tool === "planMedicalYear") {
      const rows = sortedBy(
        rowsOf(output, ["options"]).filter(
          (row) =>
            usableOffer(row, "planId", "scheme", "plan", "monthlyPremiumZar") &&
            num(row, "annualPremiumZar") !== undefined &&
            num(row, "annualShortfallZar") !== undefined &&
            num(row, "annualTotalZar") !== undefined,
        ),
        "annualTotalZar",
      );
      if (rows.length === 0) continue;
      const ids = rows.map((row, index) => {
        const props: Record<string, unknown> = {
          productId: str(row, "planId"),
          category: "medical",
          provider: str(row, "scheme"),
          name: str(row, "plan"),
          monthlyPremiumZar: num(row, "monthlyPremiumZar") ?? 0,
          annualPremiumZar: num(row, "annualPremiumZar") ?? 0,
          annualShortfallZar: num(row, "annualShortfallZar") ?? 0,
          annualTotalZar: num(row, "annualTotalZar") ?? 0,
          finePrintCatch: str(row, "finePrintCatch"),
          rank: index + 1,
        };
        const highlight = str(row, "highlight");
        if (highlight) props.highlight = highlight;
        medicalExtras(props, row);
        const id = nextId(builder, "annual");
        builder.elements[id] = { type: "AnnualCostCard", props };
        return id;
      });
      sectionIds.push(section(builder, "Cost of a year", ids));
    } else if (tool === "planHousehold") {
      const rows = sortedBy(
        rowsOf(output, ["parts"]).filter(
          (row) =>
            ["medical", "insurance", "credit"].includes(str(row, "category")) &&
            usableOffer(row, "productId", "provider", "name", "monthlyZar"),
        ),
        "monthlyZar",
      );
      if (rows.length === 0) continue;
      const ids = rows.map((row, index) => {
        const category = str(row, "category");
        const props = baseOfferProps(
          row,
          {
            id: str(row, "productId"),
            provider: str(row, "provider"),
            name: str(row, "name"),
            monthly: num(row, "monthlyZar") ?? 0,
          },
          category,
          index + 1,
        );
        putNum(props, row, "annualZar");
        // A household part is still its category's card, with only the
        // figures a part row carries; widgets stay hidden without them.
        const type =
          category === "medical"
            ? "MedicalAidCard"
            : category === "insurance"
              ? "InsuranceCard"
              : "PersonalLoanCard";
        return offerCard(builder, props, type);
      });
      sectionIds.push(
        section(
          builder,
          "Household options",
          ids,
          "Cheapest line in each category: a floor to budget from, not a recommendation.",
        ),
      );
      const metricIds: string[] = [];
      const monthlyTotal = num(output, "monthlyTotalZar");
      const annualTotal = num(output, "annualTotalZar");
      if (monthlyTotal !== undefined) {
        metricIds.push(
          metric("Monthly total", monthlyTotal, "month", `R${Math.round(monthlyTotal)}`),
        );
      }
      if (annualTotal !== undefined) {
        metricIds.push(metric("Annual total", annualTotal, "year", `R${Math.round(annualTotal)}`));
      }
      const gap = num(output, "budgetGapZar");
      const suggested = isRecord(output.inputs) && output.inputs.suggestedBudget === true;
      if (!suggested && bool(output, "withinBudget") && gap !== undefined && gap >= 0) {
        metricIds.push(metric("Monthly room left", gap, "month", `R${Math.round(gap)}`));
      }
      if (metricIds.length > 0) {
        sectionIds.push(section(builder, "Household totals", metricIds));
      }
    } else if (tool === "simulateOutOfPocket") {
      const plan = str(output, "plan");
      if (
        !plan ||
        num(output, "typicalCostZar") === undefined ||
        num(output, "medicalAidPaysZar") === undefined ||
        num(output, "outOfPocketZar") === undefined ||
        typeof output.caveat !== "string"
      ) {
        continue;
      }
      const simId = nextId(builder, "sim");
      const simProps: Record<string, unknown> = {
        plan,
        scenario: str(output, "scenario"),
        typicalCostZar: num(output, "typicalCostZar") ?? 0,
        medicalAidPaysZar: num(output, "medicalAidPaysZar") ?? 0,
        outOfPocketZar: num(output, "outOfPocketZar") ?? 0,
        caveat: str(output, "caveat"),
      };
      putNum(simProps, output, "outOfPocketSharePct");
      builder.elements[simId] = { type: "ScenarioSimulatorCard", props: simProps };
      const metricIds = [simId];
      const copay = num(output, "coPaymentZar") ?? num(output, "outOfPocketZar");
      if (copay !== undefined) {
        metricIds.push(
          metric(
            "Expected co-payment",
            copay,
            "once",
            `R${Math.round(copay)}`,
            "Benchmark costs, not a quote for specific treatment.",
          ),
        );
      }
      const shortfall = num(output, "annualShortfallZar");
      if (shortfall !== undefined) {
        metricIds.push(
          metric(
            "Expected annual gap",
            shortfall,
            "year",
            `R${Math.round(shortfall)}`,
            "Benchmark costs, not a quote for specific treatment.",
          ),
        );
      }
      sectionIds.push(section(builder, `What ${plan} pays`, metricIds));
    }
  }

  if (sectionIds.length === 0) return null;
  const caveatsId = caveatsFor(builder, parts);
  const extras = [chartId, caveatsId].filter((id): id is string => id !== null);

  if (sectionIds.length === 1 && extras.length === 0) {
    return { root: sectionIds[0], elements: builder.elements } as unknown as Spec;
  }
  builder.elements.root = {
    type: "SectionGrid",
    props: { title: "Comparison", columns: 1 },
    children: [...sectionIds, ...extras],
  };
  return { root: "root", elements: builder.elements } as unknown as Spec;
}

/** Model-only leaf components the builder does not produce but may graft on. */
const GRAFTABLE_TYPES = new Set(["CompareTableCard", "RefineButton", "QuoteCheckCard"]);

type AnyElement = {
  type?: unknown;
  props?: Record<string, unknown>;
  children?: string[];
  [key: string]: unknown;
};

/**
 * The spec of record for a finished turn. The built spec has primacy: when
 * the builder can price the turn and the result verifies, it is used —
 * with the model's section titles and graftable extras carried over only
 * when the grafted whole still verifies. The model's own spec is returned
 * when the builder has nothing (prose/intake/refusal turns) or cannot
 * verify either, so failures still surface as failures with a retry.
 */
export function resolveRenderedSpec(
  modelSpec: Spec | null,
  parts: readonly CheckPart[],
  options: { builderOnly?: boolean } = {},
): Spec | null {
  const built = buildSpecFromToolParts(parts);

  // Builder-only (plan 037 kill switches): the model path is paused for
  // grounding failures, so the built spec is the only spec of record and
  // there is no model-spec fallback at all. Null means nothing built
  // verified; callers that enforce builder-only must fail the turn then,
  // never fall back to the model's spec.
  if (options.builderOnly) {
    return built && verifySpec(built, parts).ok ? built : null;
  }

  if (!built) return modelSpec;
  if (!verifySpec(built, parts).ok) return modelSpec;

  if (!modelSpec) return built;

  // Deep clone before grafting: titles and root children are mutated below, and a shallow
  // copy would leak those trial mutations into `built` itself — the fallback returned when
  // the grafted whole fails verification would then carry the model's titles and dangling
  // model-* child references whose elements were only ever added to this copy.
  const elements = structuredClone(built.elements) as Record<string, AnyElement>;
  const modelElements = modelSpec.elements as Record<string, AnyElement>;

  // Titles: carry the model's section titles onto the built sections in
  // order. Untraced figures in a grafted title fail the combined check below.
  const builtSections = Object.entries(elements)
    .filter(([id, el]) => el.type === "SectionGrid" && id !== built.root)
    .map(([, el]) => el);
  const modelSections = Object.entries(modelElements)
    .filter(([id, el]) => el.type === "SectionGrid" && id !== modelSpec.root)
    .map(([, el]) => el);
  modelSections.forEach((sectionEl, index) => {
    const target = builtSections[index];
    if (!target || !isRecord(sectionEl.props)) return;
    const targetProps = (target.props ??= {});
    if (typeof sectionEl.props.title === "string" && sectionEl.props.title.trim()) {
      targetProps.title = sectionEl.props.title;
    }
    if (typeof sectionEl.props.subtitle === "string" && sectionEl.props.subtitle.trim()) {
      targetProps.subtitle = sectionEl.props.subtitle;
    }
  });

  // Extras: leaf model elements the builder never emits.
  const extraIds: string[] = [];
  for (const [id, el] of Object.entries(modelElements)) {
    if (!GRAFTABLE_TYPES.has(String(el.type))) continue;
    if (Array.isArray(el.children) && el.children.length > 0) continue;
    const graftId = `model-${id}`;
    if (graftId in elements) continue;
    elements[graftId] = structuredClone(el);
    extraIds.push(graftId);
  }
  if (extraIds.length === 0) {
    const titled = { root: built.root, elements } as unknown as Spec;
    return verifySpec(titled, parts).ok ? titled : built;
  }

  const rootEl = elements[built.root];
  let combined: Spec;
  if (rootEl?.type === "SectionGrid" && Array.isArray(rootEl.children)) {
    rootEl.children = [...rootEl.children, ...extraIds];
    combined = { root: built.root, elements } as unknown as Spec;
  } else {
    elements.root = {
      type: "SectionGrid",
      props: { title: "Comparison", columns: 1 },
      children: [built.root, ...extraIds],
    };
    combined = { root: "root", elements } as unknown as Spec;
  }
  return verifySpec(combined, parts).ok ? combined : (built as Spec);
}
