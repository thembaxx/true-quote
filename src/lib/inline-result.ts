import { DEFAULT_EVENT_MIX } from "./engine/medical";
import type { Spec } from "@json-render/core";
import { OFFER_NUMERIC_ATTRIBUTES, OFFER_CARD_TYPES } from "@/lib/verify/fields";

import type { z } from "zod";
import {
  creditCardLimitSearchSchema,
  creditCardSearchSchema,
  creditSearchSchema,
  homeLoanSearchSchema,
  insuranceSearchSchema,
} from "./inputs";

export type InlineAdjustmentContext =
  | { kind: "medical"; gpVisitsPerYear?: number }
  | ({ kind: "insurance" } & z.infer<typeof insuranceSearchSchema>)
  | ({ kind: "credit" } & z.infer<typeof creditSearchSchema>)
  | ({ kind: "home-loan" } & z.infer<typeof homeLoanSearchSchema>)
  | ({ kind: "credit-card-payoff" } & z.infer<typeof creditCardSearchSchema>)
  | ({ kind: "credit-card-limit" } & z.infer<typeof creditCardLimitSearchSchema>);

export function adjustmentFor(
  call: { tool: string; inputs: Record<string, unknown> },
  offers: InlineOffer[],
): InlineAdjustmentContext | undefined {
  const { tool, inputs } = call;
  const category = offers[0]?.category;
  if (!category || !offers.every((o) => o.category === category)) return;
  if (
    category === "medical" &&
    offers.length > 1 &&
    (tool === "planMedicalYear" || tool === "searchMedicalPlans")
  ) {
    const visits =
      inputs.gpVisitsPerYear ??
      (tool === "planMedicalYear" ? DEFAULT_EVENT_MIX.gpVisitsPerYear : undefined);
    return {
      kind: "medical",
      gpVisitsPerYear: typeof visits === "number" && Number.isInteger(visits) ? visits : undefined,
    };
  }
  if (category === "insurance" && tool === "searchInsuranceQuotes") {
    const result = insuranceSearchSchema.safeParse(inputs);
    if (result.success) return { kind: "insurance", ...result.data };
  }
  if (category !== "credit") return;
  switch (tool) {
    case "calculateCreditOptions": {
      const result = creditSearchSchema.safeParse(inputs);
      if (result.success) return { kind: "credit", ...result.data };
      break;
    }
    case "calculateHomeLoanOptions": {
      const result = homeLoanSearchSchema.safeParse(inputs);
      if (result.success) return { kind: "home-loan", ...result.data };
      break;
    }
    case "calculateCreditCardOptions": {
      const result = creditCardSearchSchema.safeParse(inputs);
      if (result.success) return { kind: "credit-card-payoff", ...result.data };
      break;
    }
    case "searchCreditCards": {
      const result = creditCardLimitSearchSchema.safeParse(inputs);
      if (result.success) return { kind: "credit-card-limit", ...result.data };
      break;
    }
  }
}

export type InlineCategory = "medical" | "insurance" | "credit";

export interface InlineOffer {
  productId: string;
  category: InlineCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  annualTotalZar?: number;
  annualPremiumZar?: number;
  annualShortfallZar?: number;
  finePrintCatch: string;
  highlight?: string;
  rank?: number;
  attributes?: Partial<Record<string, number>>;
}

export interface InlineMetric {
  label: string;
  value: string;
  hint?: string;
  tone?: "emerald" | "amber" | "neutral";
}

export interface InlineScenario {
  plan: string;
  scenario: string;
  typicalCostZar: number;
  medicalAidPaysZar: number;
  outOfPocketZar: number;
  caveat: string;
}

export interface InlineSummary {
  offers: InlineOffer[];
  /** The option the engine ranked first, or the cheapest comparable row. */
  best: InlineOffer | null;
  metrics: InlineMetric[];
  scenario: InlineScenario | null;
  /** Whether the best row came from the engine rank or the lowest price. */
  basis: "rank" | "price";
  /** Number of priced offers, not the number of cards. */
  count: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asNumber = (value: unknown): number | null => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const asString = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

const isCategory = (value: unknown): value is InlineCategory =>
  value === "medical" || value === "insurance" || value === "credit";

function readOffer(props: Record<string, unknown>): InlineOffer | null {
  const productId = asString(props.productId);
  const provider = asString(props.provider);
  const name = asString(props.name ?? props.productName);
  const monthlyZar =
    asNumber(props.monthlyZar) ??
    asNumber(props.monthlyPremiumZar) ??
    asNumber(props.monthlyTotalZar);
  const finePrintCatch = asString(props.finePrintCatch);

  if (!productId || !provider || !name || monthlyZar === null) return null;

  const category = isCategory(props.category) ? props.category : null;
  if (!category) return null;

  const annualTotalZar = asNumber(props.annualTotalZar);
  const annualPremiumZar = asNumber(props.annualPremiumZar);
  const annualShortfallZar = asNumber(props.annualShortfallZar);
  const rank = asNumber(props.rank);
  const attributes: Partial<Record<string, number>> = {};
  for (const { key } of OFFER_NUMERIC_ATTRIBUTES) {
    const value = props[key];
    if (typeof value === "number" && Number.isFinite(value)) attributes[key] = value;
  }

  return {
    productId,
    category,
    provider,
    name,
    monthlyZar,
    ...(annualTotalZar !== null ? { annualTotalZar } : {}),
    ...(annualPremiumZar !== null ? { annualPremiumZar } : {}),
    ...(annualShortfallZar !== null ? { annualShortfallZar } : {}),
    finePrintCatch,
    ...(Object.keys(attributes).length ? { attributes } : {}),
    ...(asString(props.highlight) ? { highlight: asString(props.highlight) } : {}),
    ...(rank !== null ? { rank } : {}),
  };
}

/**
 * Projects the verified spec into the one answer the reply is making.
 *
 * This is deliberately not a second catalog: the model still composes the
 * cards, and only a spec that has already passed verifySpec is allowed here.
 * The projection copies values out of those cards, so it cannot invent a
 * figure that the rate table did not carry.
 */
const MAX_DEPTH = 8;
const MAX_COPIES = 200;

const getPath = (value: unknown, path: string): unknown => {
  const parts = path.split("/").filter(Boolean);
  let current: unknown = value;
  for (const part of parts) {
    if (!isRecord(current)) return undefined;
    current = current[part];
  }
  return current;
};

const resolveValue = (
  value: unknown,
  state: unknown,
  scopes: Record<string, unknown>[],
): unknown => {
  if (Array.isArray(value)) return value.map((item) => resolveValue(item, state, scopes));
  if (!isRecord(value)) return value;

  if (typeof value.$item === "string") {
    const scope = scopes[scopes.length - 1];
    return scope ? scope[value.$item] : undefined;
  }
  if (typeof value.$state === "string") return getPath(state, value.$state);

  const resolved: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    resolved[key] = resolveValue(item, state, scopes);
  }
  return resolved;
};

const repeatItems = (
  repeat: unknown,
  state: unknown,
  scopes: Record<string, unknown>[],
): unknown[] | null => {
  if (!isRecord(repeat) || !("statePath" in repeat)) return null;
  const path = repeat.statePath;
  const source =
    typeof path === "string"
      ? getPath(state, path)
      : isRecord(path) && typeof path.$item === "string"
        ? scopes[scopes.length - 1]?.[path.$item]
        : undefined;
  return Array.isArray(source) ? source : null;
};

/**
 * Projects the verified spec into the one answer the reply is making.
 *
 * This is deliberately not a second catalog: the model still composes the
 * cards, and only a spec that has already passed verifySpec is allowed here.
 * The projection copies values out of those cards, so it cannot invent a
 * figure that the rate table did not carry.
 *
 * A card inside a repeat is a template; the inline answer is built from the
 * state rows that template renders, never from the unresolved `$item` props.
 */
export function readInlineSummary(spec: Spec | null | undefined): InlineSummary | null {
  if (!spec) return null;

  const offers = new Map<string, InlineOffer>();
  const metrics: InlineMetric[] = [];
  let scenario: InlineScenario | null = null;
  let visited = 0;

  const collect = (element: Record<string, unknown>, scopes: Record<string, unknown>[]) => {
    if (typeof element.type !== "string") return;
    const props = resolveValue(isRecord(element.props) ? element.props : {}, spec.state, scopes);
    if (!isRecord(props)) return;

    if (OFFER_CARD_TYPES.includes(element.type) || element.type === "AnnualCostCard") {
      const offer = readOffer(props);
      if (!offer) return;
      const existing = offers.get(offer.productId);
      if (
        !existing ||
        (offer.annualTotalZar !== undefined && existing.annualTotalZar === undefined)
      ) {
        offers.set(offer.productId, offer);
      }
      return;
    }

    if (element.type === "MetricCard") {
      const label = asString(props.label);
      const value = asString(props.value);
      // Metrics are usually a figure and a short state, but a turn can use one
      // to carry a short paragraph. Keep it as prose; the widget decides not to
      // set a sentence in the display figure.
      if (label && label.length <= 120 && value.length > 0 && value.length <= 1000) {
        metrics.push({
          label,
          value,
          ...(asString(props.hint) ? { hint: asString(props.hint) } : {}),
          ...(props.tone === "emerald" || props.tone === "amber" || props.tone === "neutral"
            ? { tone: props.tone }
            : {}),
        });
      }
      return;
    }

    if (element.type === "ScenarioSimulatorCard" && !scenario) {
      const typicalCostZar = asNumber(props.typicalCostZar);
      const medicalAidPaysZar = asNumber(props.medicalAidPaysZar);
      const outOfPocketZar = asNumber(props.outOfPocketZar);
      const plan = asString(props.plan);
      const name = asString(props.scenario);
      if (
        typicalCostZar !== null &&
        medicalAidPaysZar !== null &&
        outOfPocketZar !== null &&
        plan &&
        name
      ) {
        scenario = {
          plan,
          scenario: name,
          typicalCostZar,
          medicalAidPaysZar,
          outOfPocketZar,
          caveat: asString(props.caveat),
        };
      }
    }
  };

  const walk = (key: string, scopes: Record<string, unknown>[], depth: number) => {
    if (depth > MAX_DEPTH || visited++ > MAX_COPIES) return;
    const raw = spec.elements[key];
    if (!isRecord(raw) || typeof raw.type !== "string") return;

    const items = repeatItems(raw.repeat, spec.state, scopes);
    const copies: Record<string, unknown>[] = items
      ? items.map(() => ({ ...raw, repeat: undefined }))
      : [raw];
    const scopeFor = (index: number) =>
      items ? [...scopes, isRecord(items[index]) ? items[index] : { value: items[index] }] : scopes;

    copies.forEach((copy, index) => {
      const childScopes = scopeFor(index);
      const visible = copy.visible;
      if (visible === false) return;
      collect(copy, childScopes);
      for (const child of Array.isArray(copy.children) ? copy.children : []) {
        if (typeof child === "string") walk(child, childScopes, depth + 1);
      }
    });
  };

  walk(spec.root, [], 0);

  const rows = [...offers.values()];
  const allAnnual = rows.length > 0 && rows.every((row) => row.annualTotalZar !== undefined);
  const priceOf = (row: InlineOffer) =>
    allAnnual && row.annualTotalZar !== undefined ? row.annualTotalZar : row.monthlyZar;
  const rankedByEngine = rows.find((row) => row.rank === 1) ?? null;
  const ranked = rankedByEngine ?? [...rows].sort((a, b) => priceOf(a) - priceOf(b))[0] ?? null;
  const basis: "rank" | "price" = rankedByEngine ? "rank" : "price";

  if (!ranked && metrics.length === 0 && !scenario) return null;

  return {
    offers: rows,
    best: ranked,
    metrics,
    scenario,
    basis,
    count: rows.length,
  };
}
