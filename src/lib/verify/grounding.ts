/**
 * Grounding check for a finished assistant turn.
 *
 * The product promise is that every figure on screen traces back to a rate
 * table. The model, not the engine, decides which numbers reach the cards, so
 * this module re-derives the promise from the tool results in the same turn and
 * reports anything that does not match. It has no imports, so it runs in the
 * component, on the server and in scripts/grounding-check.mjs.
 */

export type Severity = "error" | "warning";

export type FindingCode =
  | "unknown_product"
  | "price_mismatch"
  | "provider_mismatch"
  | "name_mismatch"
  | "fine_print_mismatch"
  | "untraced_figure"
  | "unknown_simulation"
  | "unsorted_grid"
  | "rank_mismatch"
  | "arithmetic_mismatch";

export interface Finding {
  code: FindingCode;
  severity: Severity;
  /** Spec element key, so a caller can mark the exact card. */
  element: string;
  /** Product this finding refers to, when it refers to one. */
  productId?: string;
  message: string;
}

export interface VerificationReport {
  /** False when at least one error was raised. Warnings never block. */
  ok: boolean;
  /** Figures on screen that this check could read. */
  figures: number;
  /** Of those, how many were found in a tool result. */
  traced: number;
  /** Tool results that were searched. */
  calls: number;
  errors: Finding[];
  warnings: Finding[];
}

/** The part shape this check reads, kept structural so the module stays import-free. */
export interface CheckPart {
  type: string;
  output?: unknown;
  result?: unknown;
}

export interface CheckElement {
  type: string;
  props?: Record<string, unknown>;
  children?: string[];
}

export interface CheckSpec {
  root: string;
  elements: Record<string, CheckElement>;
}

const MAX_DEPTH = 8;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A value the renderer resolves later (state or item binding), so it cannot be checked here. */
const isDynamic = (value: unknown): boolean =>
  isRecord(value) &&
  ["$state", "$item", "$index", "$bindState", "$statePath"].some((key) => key in value);

const cents = (amount: number): number => Math.round(amount * 100);

const normalise = (text: unknown): string =>
  typeof text === "string" ? text.trim().replace(/\s+/g, " ").toLowerCase() : "";

function asNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[^\d.,-]/g, "");
  if (cleaned === "") return null;
  const parsed = Number(cleaned.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Pulls rand figures out of display text such as "R2 040 / month". */
function readFigures(text: string): number[] {
  const figures: number[] = [];
  for (const match of text.matchAll(/\d[\d\s\u00a0\u202f,.]*/g)) {
    const raw = match[0].replace(/[\s\u00a0\u202f]/g, "").replace(/[.,]+$/, "");
    let normalised = raw;
    if (raw.includes(",") && raw.includes(".")) normalised = raw.replace(/,/g, "");
    else if (raw.includes(",")) {
      const tail = raw.slice(raw.lastIndexOf(",") + 1);
      normalised = tail.length === 2 ? raw.replace(/,/g, ".") : raw.replace(/,/g, "");
    }
    const parsed = Number(normalised);
    if (Number.isFinite(parsed)) figures.push(parsed);
  }
  return figures;
}

/** One comparable offer, as a tool result carried it. */
export interface RateRow {
  productId: string;
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch: string;
}

interface SimulationRow {
  plan: string;
  scenario: string;
  typicalCostZar: number;
  outOfPocketZar: number;
}

/** Reads one offer row from any search tool, whatever its category calls its fields. */
function readRow(item: Record<string, unknown>): RateRow | null {
  const productId =
    typeof item.productId === "string"
      ? item.productId
      : typeof item.planId === "string"
        ? item.planId
        : typeof item.offerId === "string"
          ? item.offerId
          : "";
  const provider =
    typeof item.provider === "string"
      ? item.provider
      : typeof item.scheme === "string"
        ? item.scheme
        : typeof item.lender === "string"
          ? item.lender
          : "";
  const name =
    typeof item.plan === "string"
      ? item.plan
      : typeof item.product === "string"
        ? item.product
        : typeof item.name === "string"
          ? item.name
          : "";
  const monthlyZar =
    asNumber(item.monthlyZar) ?? asNumber(item.monthlyPremiumZar) ?? asNumber(item.monthlyTotalZar);

  if (!productId || !provider || !name || monthlyZar === null) return null;
  return {
    productId,
    provider,
    name,
    monthlyZar,
    finePrintCatch: typeof item.finePrintCatch === "string" ? item.finePrintCatch : "",
  };
}

function readSimulation(item: Record<string, unknown>): SimulationRow | null {
  const typicalCostZar = asNumber(item.typicalCostZar);
  const outOfPocketZar = asNumber(item.outOfPocketZar);
  if (typicalCostZar === null || outOfPocketZar === null) return null;
  return {
    plan: typeof item.plan === "string" ? item.plan : "",
    scenario: typeof item.scenario === "string" ? item.scenario : "",
    typicalCostZar,
    outOfPocketZar,
  };
}

interface Grounding {
  rows: Map<string, RateRow>;
  simulations: SimulationRow[];
  /** Every number that appeared anywhere in a tool result, in cents. */
  amounts: Set<number>;
  calls: number;
}

function collect(node: unknown, grounding: Grounding, depth: number): void {
  if (depth > MAX_DEPTH || node === null || node === undefined) return;

  if (typeof node === "number") {
    if (Number.isFinite(node)) grounding.amounts.add(cents(node));
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) collect(item, grounding, depth + 1);
    return;
  }
  if (!isRecord(node)) return;

  const row = readRow(node);
  if (row && !grounding.rows.has(row.productId)) grounding.rows.set(row.productId, row);

  const simulation = readSimulation(node);
  if (simulation) grounding.simulations.push(simulation);

  for (const value of Object.values(node)) collect(value, grounding, depth + 1);
}

/** The rate rows and figures a set of tool results backs. */
export function readGrounding(parts: readonly CheckPart[]): Grounding {
  const grounding: Grounding = { rows: new Map(), simulations: [], amounts: new Set(), calls: 0 };

  for (const part of parts) {
    if (!part.type.startsWith("tool-")) continue;
    const output = part.output ?? part.result;
    if (output === undefined || output === null) continue;
    grounding.calls += 1;
    collect(output, grounding, 0);
  }

  return grounding;
}

const rand = (amount: number): string => `R${amount.toLocaleString("en-ZA")}`;

/** Checks every figure and label in a finished spec against the tool results of the same turn. */
export function verifySpec(
  spec: CheckSpec | null | undefined,
  parts: readonly CheckPart[],
): VerificationReport {
  const grounding = readGrounding(parts);
  const elements = spec?.elements ?? {};
  const errors: Finding[] = [];
  const warnings: Finding[] = [];
  let figures = 0;
  let traced = 0;

  const record = (finding: Finding): void => {
    if (finding.severity === "error") errors.push(finding);
    else warnings.push(finding);
  };

  /** Counts one figure and reports it when no tool result carries that number. */
  const checkFigure = (element: string, label: string, value: number, productId?: string): boolean => {
    figures += 1;
    if (grounding.amounts.has(cents(value))) {
      traced += 1;
      return true;
    }
    record({
      code: "untraced_figure",
      severity: "error",
      element,
      ...(productId ? { productId } : {}),
      message: `${label} of ${rand(value)} is not in any tool result.`
    });
    return false;
  };

  const checkOffer = (key: string, props: Record<string, unknown>): void => {
    const productId = typeof props.productId === "string" ? props.productId : "";
    const row = grounding.rows.get(productId);

    if (!row) {
      record({
        code: "unknown_product",
        severity: "error",
        element: key,
        ...(productId ? { productId } : {}),
        message: `Product "${productId || "(none)"}" is not in any tool result.`
      });
      return;
    }

    const price = isDynamic(props.monthlyZar)
      ? null
      : (asNumber(props.monthlyZar) ??
        (isDynamic(props.monthlyPremiumZar) ? null : asNumber(props.monthlyPremiumZar)));
    if (price !== null) {
      figures += 1;
      if (cents(price) === cents(row.monthlyZar)) traced += 1;
      else {
        record({
          code: "price_mismatch",
          severity: "error",
          element: key,
          productId,
          message: `${row.name} shows ${rand(price)} but the rate table row says ${rand(row.monthlyZar)}.`
        });
      }
    }

    const provider = normalise(props.provider);
    if (provider !== normalise(row.provider)) {
      record({
        code: "provider_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `Provider "${String(props.provider ?? "(none)")}" does not match the source row, ${row.provider}.`
      });
    }

    const name = props.name ?? props.productName;
    if (normalise(name) !== normalise(row.name)) {
      record({
        code: "name_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `Plan name "${String(name ?? "(none)")}" does not match the source row, ${row.name}.`
      });
    }

    if (typeof props.finePrintCatch === "string" && row.finePrintCatch !== "") {
      if (normalise(props.finePrintCatch) !== normalise(row.finePrintCatch)) {
        record({
          code: "fine_print_mismatch",
          severity: "error",
          element: key,
          productId,
          message: "Fine print does not match the rate table row.",
        });
      }
    }
  };

  /** A plan priced over twelve months: the three annual figures plus the arithmetic between them. */
  const checkAnnual = (key: string, props: Record<string, unknown>): void => {
    const productId = typeof props.productId === "string" ? props.productId : "";

    for (const [prop, label] of [
      ["annualPremiumZar", "Annual premiums"],
      ["annualShortfallZar", "Annual out of pocket"],
      ["annualTotalZar", "Annual total"],
    ] as const) {
      const value = isDynamic(props[prop]) ? null : asNumber(props[prop]);
      if (value !== null) checkFigure(key, label, value, productId);
    }

    const monthly = isDynamic(props.monthlyPremiumZar) ? null : asNumber(props.monthlyPremiumZar);
    const premium = isDynamic(props.annualPremiumZar) ? null : asNumber(props.annualPremiumZar);
    const shortfall = isDynamic(props.annualShortfallZar) ? null : asNumber(props.annualShortfallZar);
    const total = isDynamic(props.annualTotalZar) ? null : asNumber(props.annualTotalZar);

    if (monthly !== null && premium !== null && cents(premium) !== cents(monthly * 12)) {
      record({
        code: "arithmetic_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `Twelve months at ${rand(monthly)} is ${rand(monthly * 12)}, not ${rand(premium)}.`,
      });
    }

    if (premium !== null && shortfall !== null && total !== null && cents(total) !== cents(premium + shortfall)) {
      record({
        code: "arithmetic_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `${rand(premium)} plus ${rand(shortfall)} is ${rand(premium + shortfall)}, not ${rand(total)}.`,
      });
    }
  };

  const checkMetric = (key: string, props: Record<string, unknown>): void => {
    const value = typeof props.value === "string" ? props.value : typeof props.value === "number" ? String(props.value) : "";
    for (const figure of readFigures(value)) checkFigure(key, "Figure", figure);
  };

  const checkSimulation = (key: string, props: Record<string, unknown>): void => {
    const plan = normalise(props.plan);
    const scenario = normalise(props.scenario);
    const source = grounding.simulations.find(
      (row) => normalise(row.plan) === plan && normalise(row.scenario) === scenario,
    );

    if (!source) {
      record({
        code: "unknown_simulation",
        severity: "warning",
        element: key,
        message: "Scenario card does not match a simulation result.",
      });
    }

    for (const [label, prop] of [
      ["Typical cost", "typicalCostZar"],
      ["Scheme pays", "medicalAidPaysZar"],
      ["You pay", "outOfPocketZar"],
    ] as const) {
      const value = isDynamic(props[prop]) ? null : asNumber(props[prop]);
      if (value !== null) checkFigure(key, label, value);
    }
  };

  const checkGrid = (key: string, children: string[]): void => {
    const priced: { price: number; rank: number | null; category: string; type: string }[] = [];

    for (const childKey of children) {
      const child = elements[childKey];
      if (
        !child ||
        (child.type !== "ProductComparisonCard" &&
          child.type !== "ActionButton" &&
          child.type !== "AnnualCostCard")
      ) {
        continue;
      }
      const props = isRecord(child.props) ? child.props : {};
      const price =
        child.type === "AnnualCostCard"
          ? isDynamic(props.annualTotalZar)
            ? null
            : asNumber(props.annualTotalZar)
          : isDynamic(props.monthlyZar)
            ? null
            : asNumber(props.monthlyZar);
      if (price === null) continue;
      priced.push({
        price,
        rank: asNumber(props.rank),
        category: typeof props.category === "string" ? props.category : "",
        type: child.type,
      });
    }

    // A grid that mixes categories or price bases is ordered by judgement, not by price.
    if (priced.length < 2 || new Set(priced.map((row) => row.category)).size !== 1) return;
    if (new Set(priced.map((row) => row.type)).size !== 1) return;

    const unsorted = priced.some((row, index) => index > 0 && row.price < priced[index - 1].price - 0.005);
    if (unsorted) {
      record({
        code: "unsorted_grid",
        severity: "warning",
        element: key,
        message: "Cards are not sorted cheapest first.",
      });
    }

    const cheapest = Math.min(...priced.map((row) => row.price));
    const featured = priced.find((row) => row.rank === 1);
    if (featured && Math.abs(featured.price - cheapest) > 0.005) {
      record({
        code: "rank_mismatch",
        severity: "error",
        element: key,
        message: `Rank 1 is ${rand(featured.price)} but the cheapest card is ${rand(cheapest)}.`
      });
    }
  };

  for (const [key, element] of Object.entries(elements)) {
    if (!element || typeof element.type !== "string") continue;
    const props = isRecord(element.props) ? element.props : {};

    if (
      element.type === "ProductComparisonCard" ||
      element.type === "ActionButton" ||
      element.type === "AnnualCostCard"
    ) {
      checkOffer(key, props);
    }
    if (element.type === "AnnualCostCard") checkAnnual(key, props);
    else if (element.type === "MetricCard") checkMetric(key, props);
    else if (element.type === "ScenarioSimulatorCard") checkSimulation(key, props);
    else if (element.type === "SectionGrid") checkGrid(key, element.children ?? []);
  }

  return { ok: errors.length === 0, figures, traced, calls: grounding.calls, errors, warnings };
}