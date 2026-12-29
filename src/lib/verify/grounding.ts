/**
 * Grounding check for a finished assistant turn.
 *
 * The product promise is that every figure on screen traces back to a rate
 * table. The model, not the engine, decides which numbers reach the cards, so
 * this module re-derives the promise from the tool results in the same turn and
 * reports anything that does not match. Its only import is the pure field
 * registry (./fields), so it still runs in the component, on the server and
 * in tests/unit/grounding.test.js.
 */

import {
  OFFER_CARD_TYPES,
  OFFER_GAP_FILL_KEYS,
  OFFER_NUMERIC_ATTRIBUTES,
  OFFER_STRING_ATTRIBUTES,
} from "./fields";

export type Severity = "error" | "warning";

export type FindingCode =
  | "unknown_product"
  | "price_mismatch"
  | "provider_mismatch"
  | "name_mismatch"
  | "category_mismatch"
  | "fine_print_mismatch"
  | "untraced_figure"
  | "unknown_simulation"
  | "unsorted_grid"
  | "rank_mismatch"
  | "arithmetic_mismatch"
  | "untraceable_layout"
  | "untraced_prose"
  | "attribute_mismatch"
  | "untraced_caveat"
  | "compare_product_mismatch";

/** The three rate tables a card can be priced from, as the tool that returned it knows it. */
export type Category = "medical" | "insurance" | "credit";

export const isCategory = (value: unknown): value is Category =>
  value === "medical" || value === "insurance" || value === "credit";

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
  /** The sentence of a text part, when it has one. */
  text?: string;
  output?: unknown;
  result?: unknown;
}

export interface CheckElement {
  type: string;
  props?: Record<string, unknown>;
  children?: string[];
  /** Renders the children once per item in a state array, as json-render does. */
  repeat?: unknown;
  /** Event bindings the renderer registers; the checker cannot trace what they dispatch. */
  on?: unknown;
  /** Renderer-side watch handlers; same invisibility to the check as `on`. */
  watch?: unknown;
}

export interface CheckSpec {
  root: string;
  elements: Record<string, CheckElement>;
  /** The state the spec seeds, which is where repeats and $state read from. */
  state?: unknown;
}

const MAX_DEPTH = 8;

/**
 * Ceilings on what one spec may expand to. The model supplies both the repeat source and
 * the state array behind it, so without a bound a single bad patch could make the check
 * allocate without limit. Hitting a ceiling is reported as an error, so nothing in that
 * turn can lock: refusing is safe, guessing is not.
 */
const MAX_REPEAT_ITEMS = 200;
const MAX_COPIES = 2000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * A value the renderer resolves later (state or item binding), so it cannot be checked here.
 * The key set mirrors @json-render/core's built-in prop expressions exactly: anything the
 * renderer evaluates must either be resolved here (see resolveScoped) or land here and fail
 * closed as untraceable — never pass unchecked because the checker didn't know the key.
 */
const isDynamic = (value: unknown): boolean =>
  isRecord(value) &&
  [
    "$state",
    "$item",
    "$index",
    "$bindState",
    "$statePath",
    "$bindItem",
    "$cond",
    "$computed",
    "$template",
  ].some((key) => key in value);

/**
 * True when an element leaves any of its values to the renderer: a repeat over state, or a
 * prop path such as {"$item":"monthlyZar"}. The number only exists once the browser has
 * resolved it, so this check cannot see the figure that ends up on screen.
 *
 * `visible` is deliberately ignored: it decides whether a card is shown, not what its
 * figures are. Treating it as deferred marked an honest conditional layout as untraceable
 * and blocked every lock in the turn, which is a trust loss for a correct answer.
 */
const DEFERRED_KEYS = ["repeat"] as const;

function defers(element: CheckElement): boolean {
  const walk = (node: unknown, depth: number): boolean => {
    if (depth > MAX_DEPTH) return false;
    if (isDynamic(node)) return true;
    if (Array.isArray(node)) return node.some((entry) => walk(entry, depth + 1));
    if (!isRecord(node)) return false;
    if (DEFERRED_KEYS.some((key) => key in node)) return true;
    return Object.entries(node).some(([key, value]) => key !== "visible" && walk(value, depth + 1));
  };

  return walk(element, 0);
}

/**
 * Reads a pointer such as "/plans/0/monthlyZar" out of a state tree or a repeat item.
 * Mirrors the renderer's getByPath: JSON-pointer unescaping (~1, ~0) and own-property reads
 * only, so "/__proto__" or "/constructor/prototype" resolve to nothing instead of leaking
 * prototype-chain values the renderer would never show.
 */
function readPath(node: unknown, path: string): unknown {
  let current = node;
  for (const rawKey of path.replace(/^\/+/, "").split("/")) {
    const key = rawKey.replace(/~1/g, "/").replace(/~0/g, "~");
    if (key === "") continue;
    if (Array.isArray(current)) {
      if (!/^\d+$/.test(key)) return undefined;
      current = current[Number(key)];
    } else if (isRecord(current) && Object.hasOwn(current, key)) current = current[key];
    else return undefined;
  }
  return current;
}

interface ItemScope {
  item: unknown;
  index: number;
  /** State path the repeat reads its items from; $bindItem resolves against it. */
  basePath?: string;
}

/** Substitutes ${path} references the way the renderer's $template resolution does. */
function resolveTemplate(template: string, scope: ItemScope | null, state: unknown): string {
  return template.replace(/\$\{([^}]+)\}/g, (_match, rawPath: string) => {
    let resolved: unknown;
    if (rawPath.startsWith("/")) resolved = readPath(state, rawPath);
    else if (scope) {
      resolved = readPath(scope.item, rawPath);
      if (resolved === undefined) resolved = readPath(state, `/${rawPath}`);
    } else resolved = readPath(state, `/${rawPath}`);
    return resolved === undefined || resolved === null ? "" : String(resolved);
  });
}

/**
 * Pins down as much of a prop as the repeat scope and the state allow. Anything left over
 * is still a binding, so the caller reports it rather than checking a guessed figure.
 */
function resolveScoped(
  value: unknown,
  scope: ItemScope | null,
  state: unknown,
  depth = 0,
): unknown {
  // A pathological spec can nest props arbitrarily deep via stream patches; past the depth
  // the checker reads elements at, leave the value unresolved (fail-closed) rather than
  // recursing until the stack gives out.
  if (depth > MAX_DEPTH) return value;
  if (Array.isArray(value)) {
    return value.map((entry) => resolveScoped(entry, scope, state, depth + 1));
  }
  if (!isRecord(value)) return value;

  if (typeof value.$item === "string") {
    // Outside a repeat there is no item to read, so the binding is still unresolved. Inside
    // one, a missing field is simply an absent prop, which is normal for optional fields.
    if (!scope) return value;
    return readPath(scope.item, value.$item);
  }
  if (value.$index === true) return scope ? scope.index : value;
  if (typeof value.$state === "string") {
    const read = readPath(state, value.$state);
    return read === undefined ? value : read;
  }
  if (typeof value.$bindItem === "string") {
    // Renderer-side two-way binding into the repeat's state array; resolved against the
    // repeat base path the same way, so the value the person sees is the value checked.
    if (!scope?.basePath) return value;
    const read =
      value.$bindItem === ""
        ? readPath(state, scope.basePath)
        : readPath(state, `${scope.basePath}/${value.$bindItem}`);
    return read === undefined ? value : read;
  }
  if (typeof value.$template === "string") {
    return resolveTemplate(value.$template, scope, state);
  }
  // $cond and $computed stay unresolved on purpose: conditions and registered functions are
  // renderer behaviour this check does not reimplement, so defers() reports the element as
  // untraceable instead of checking a guessed branch.
  if (isDynamic(value)) return value;

  const resolved: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value))
    resolved[key] = resolveScoped(inner, scope, state, depth + 1);
  return resolved;
}

/**
 * Flattens a spec into one element map, the way the renderer sees it: a repeated element
 * keeps one container and gains a child per item. Each copy carries literal props, so the
 * figures inside a list can be traced like any other.
 */
function expandSpec(spec: CheckSpec): {
  elements: Record<string, CheckElement>;
  findings: Finding[];
} {
  const out: Record<string, CheckElement> = {};
  const findings: Finding[] = [];
  const visiting = new Set<string>();
  /** Children of a repeat nobody can read are rendered by nobody, so they are not swept in. */
  const claimed = new Set<string>();
  let copies = 0;
  let tooWide = false;

  const tooMany = (key: string): void => {
    if (tooWide) return;
    tooWide = true;
    findings.push({
      code: "untraceable_layout",
      severity: "error",
      element: key,
      message:
        "This comparison repeats into more cards than the check will read, so the surplus cannot be traced. Ask for a smaller comparison.",
    });
  };

  /** Structural defects are reported once per source element, however often it is copied. */
  const reported = new Set<string>();
  const reportOnce = (tag: string, element: string, message: string): void => {
    const id = `${tag}:${element}`;
    if (reported.has(id)) return;
    reported.add(id);
    findings.push({ code: "untraceable_layout", severity: "error", element, message });
  };

  const copy = (sourceKey: string, scope: ItemScope | null, depth: number): string | null => {
    // A cycle through children is not a layout the renderer bounds either; report it rather
    // than following the visiting guard into silence the turn then locks against.
    if (visiting.has(sourceKey)) {
      reportOnce(
        "cycle",
        sourceKey,
        "This comparison loops back on itself, so its cards cannot be traced.",
      );
      return null;
    }
    const source = spec.elements[sourceKey];
    if (!source) {
      reportOnce(
        "missing",
        sourceKey,
        "This comparison references a card that was never sent, so the layout cannot be traced.",
      );
      return null;
    }
    if (typeof source.type !== "string" || depth > MAX_DEPTH) {
      if (typeof source.type === "string")
        reportOnce("deep", sourceKey, "This comparison nests too deep to trace.");
      return null;
    }
    // Event/watch bindings dispatch text and actions the rendered figures never show — a
    // RefineButton prompt is checked in its props, so the same text hidden in `on` params
    // must not pass unchecked. Bindings make the element untraceable, full stop.
    if (source.on !== undefined || source.watch !== undefined) {
      reportOnce(
        "binding",
        sourceKey,
        "This card carries actions the rate table cannot read, so what it does cannot be traced.",
      );
      return null;
    }
    if (copies > MAX_COPIES) {
      tooMany(sourceKey);
      return null;
    }

    const key = sourceKey in out ? `${sourceKey}~${(copies += 1)}` : sourceKey;
    const props = isRecord(source.props) ? source.props : {};
    const resolved = resolveScoped(props, scope, spec.state);
    const elementProps = isRecord(resolved) ? resolved : props;
    const children = source.children ?? [];

    visiting.add(sourceKey);
    try {
      if (source.repeat !== undefined && source.repeat !== null) {
        const path = isRecord(source.repeat)
          ? resolveScoped(source.repeat.statePath, scope, spec.state)
          : undefined;
        const items = typeof path === "string" ? readPath(spec.state, path) : undefined;

        if (!Array.isArray(items)) {
          const claim = (elementKey: string): void => {
            const child = spec.elements[elementKey];
            if (!child || claimed.has(elementKey)) return;
            claimed.add(elementKey);
            for (const grandchild of child.children ?? []) claim(grandchild);
          };
          for (const childKey of children) claim(childKey);
          out[key] = { type: source.type, props: elementProps, children: [] };
          findings.push({
            code: "untraceable_layout",
            severity: "error",
            element: key,
            message:
              "This list repeats over data the rate table cannot read, so its cards cannot be traced.",
          });
          return key;
        }

        const expanded: string[] = [];
        if (items.length > MAX_REPEAT_ITEMS) tooMany(key);
        items.slice(0, MAX_REPEAT_ITEMS).forEach((item, index) => {
          for (const childKey of children) {
            const child = copy(
              childKey,
              { item, index, basePath: typeof path === "string" ? path : undefined },
              depth + 1,
            );
            if (child) expanded.push(child);
          }
        });
        out[key] = { type: source.type, props: elementProps, children: expanded };
        return key;
      }

      const expanded = children
        .map((childKey) => copy(childKey, scope, depth + 1))
        .filter((childKey): childKey is string => childKey !== null);
      out[key] = { type: source.type, props: elementProps, children: expanded };
      return key;
    } finally {
      visiting.delete(sourceKey);
    }
  };

  copy(spec.root, null, 0);

  // A stray element that no container reaches still renders once it is patched in, so it is
  // copied too rather than left unchecked.
  for (const sourceKey of Object.keys(spec.elements)) {
    if (!(sourceKey in out) && !claimed.has(sourceKey)) copy(sourceKey, null, 0);
  }

  return { elements: out, findings };
}

/** True when the whole spec can be checked: every repeat resolves and every prop is literal. */
export function specIsCheckable(spec: CheckSpec | null | undefined): boolean {
  if (!spec) return false;
  const { elements, findings } = expandSpec(spec);
  return findings.length === 0 && Object.values(elements).every((element) => !defers(element));
}

const cents = (amount: number): number => Math.round(amount * 100);

const normalise = (text: unknown): string =>
  typeof text === "string" ? text.trim().replace(/\s+/g, " ").toLowerCase() : "";

/**
 * Parses a digit string with . and , separators the way a South African reader writes
 * amounts: the last separator is the decimal one when both appear ("1.207,50"), a trailing
 * comma group of one or two digits is a decimal comma ("2210,00", "1,5", "99,999,99"), and
 * any other comma is a thousands separator ("2,040"). Malformed shapes (a stray minus in
 * the middle, doubled decimal points) return null rather than a guessed figure.
 */
function parseAmountText(cleaned: string): number | null {
  const negative = cleaned.startsWith("-");
  const body = negative ? cleaned.slice(1) : cleaned;
  if (!/^\d[\d.,]*$/.test(body)) return null;
  const lastComma = body.lastIndexOf(",");
  const lastDot = body.lastIndexOf(".");
  let normalised: string;
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      const noDots = body.replace(/\./g, "");
      const decimalAt = noDots.lastIndexOf(",");
      normalised = noDots.slice(0, decimalAt) + "." + noDots.slice(decimalAt + 1);
    } else {
      normalised = body.replace(/,/g, "");
    }
  } else if (lastComma >= 0) {
    const tailLength = body.length - lastComma - 1;
    normalised =
      tailLength === 1 || tailLength === 2
        ? body.slice(0, lastComma).replace(/,/g, "") + "." + body.slice(lastComma + 1)
        : body.replace(/,/g, "");
  } else {
    normalised = body;
  }
  const parsed = Number(normalised);
  return Number.isFinite(parsed) ? (negative ? -parsed : parsed) : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[^\d.,-]/g, "");
  if (cleaned === "") return null;
  return parseAmountText(cleaned);
}

/** Pulls rand figures out of display text such as "R2 040 / month". */
function readFigures(text: string): number[] {
  const figures: number[] = [];
  for (const match of text.matchAll(/\d[\d\s\u00a0\u202f,.]*/g)) {
    const raw = match[0].replace(/[\s\u00a0\u202f]/g, "").replace(/[.,]+$/, "");
    const parsed = parseAmountText(raw);
    if (parsed !== null) figures.push(parsed);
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
  /** The rate table it came from, so a card cannot relabel a premium as a loan instalment. */
  category?: Category;
  /** Structured attributes a card may copy, when the tool result carried them. */
  withinBudget?: boolean;
  tier?: string;
  excessZar?: number;
  annualPremiumZar?: number;
  annualZar?: number;
  totalCostZar?: number;
  gpCoverPct?: number;
  specialistCoverPct?: number;
  dayClinicCoverPct?: number;
  admissionCoverPct?: number;
  chronicMedsCoverPct?: number;
  annualRatePct?: number;
  monthlyInstalmentZar?: number;
  monthlyServiceFeeZar?: number;
  monthlyCreditLifeZar?: number;
  initiationFeeZar?: number;
  impactZar?: number;
  impactLabel?: string;
  lateJoinerPenaltyZar?: number;
  lateJoinerPenaltyPct?: number;
  totalRepayableZar?: number;
  monthsToSettle?: number;
  monthlyFeeZar?: number;
  minLimitZar?: number;
  maxLimitZar?: number;
  highlight?: string;
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
}

/** Which table a tool reads, so a row knows its own category even when it does not say. */
function categoryOfTool(partType: string): Category | undefined {
  if (/medical/i.test(partType)) return "medical";
  if (/insurance/i.test(partType)) return "insurance";
  // Home loans price through the credit category; credit cards match /credit/i.
  if (/homeloan/i.test(partType)) return "credit";
  if (/credit/i.test(partType)) return "credit";
  return undefined;
}

interface SimulationRow {
  plan: string;
  scenario: string;
  typicalCostZar: number;
  outOfPocketZar: number;
}

/** Reads one offer row from any search tool, whatever its category calls its fields. */
function readRow(item: Record<string, unknown>, fallback?: Category): RateRow | null {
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
    asNumber(item.monthlyZar) ??
    asNumber(item.monthlyPremiumZar) ??
    asNumber(item.monthlyTotalZar) ??
    asNumber(item.monthlyPaymentZar) ??
    // A credit card limit row carries no payment: its account fee a month is
    // the monthly figure, and it is also the figure its card heroes.
    asNumber(item.monthlyFeeZar);

  if (!productId || !provider || !name || monthlyZar === null) return null;
  const category = isCategory(item.category) ? item.category : fallback;
  const num = (key: string): number | null => asNumber(item[key]);
  const attribute = <K extends keyof RateRow>(key: K, value: RateRow[K] | null | undefined) =>
    value === null || value === undefined ? {} : { [key]: value };
  return {
    productId,
    provider,
    name,
    monthlyZar,
    finePrintCatch: typeof item.finePrintCatch === "string" ? item.finePrintCatch : "",
    ...(category ? { category } : {}),
    ...attribute("withinBudget", typeof item.withinBudget === "boolean" ? item.withinBudget : null),
    ...attribute("tier", typeof item.tier === "string" ? item.tier : null),
    ...attribute("excessZar", num("excessZar")),
    ...attribute("annualPremiumZar", num("annualPremiumZar")),
    ...attribute("annualZar", num("annualZar")),
    ...attribute("totalCostZar", num("totalCostZar")),
    ...attribute("gpCoverPct", num("gpCoverPct")),
    ...attribute("specialistCoverPct", num("specialistCoverPct")),
    ...attribute("dayClinicCoverPct", num("dayClinicCoverPct")),
    ...attribute("admissionCoverPct", num("admissionCoverPct")),
    ...attribute("chronicMedsCoverPct", num("chronicMedsCoverPct")),
    ...attribute("annualRatePct", num("annualRatePct")),
    ...attribute("monthlyInstalmentZar", num("monthlyInstalmentZar")),
    ...attribute("monthlyServiceFeeZar", num("monthlyServiceFeeZar")),
    ...attribute("monthlyCreditLifeZar", num("monthlyCreditLifeZar")),
    ...attribute("initiationFeeZar", num("initiationFeeZar")),
    ...attribute("impactZar", num("impactZar")),
    ...attribute("impactLabel", typeof item.impactLabel === "string" ? item.impactLabel : null),
    ...attribute("lateJoinerPenaltyZar", num("lateJoinerPenaltyZar")),
    ...attribute("lateJoinerPenaltyPct", num("lateJoinerPenaltyPct")),
    ...attribute("totalRepayableZar", num("totalRepayableZar")),
    ...attribute("monthsToSettle", num("monthsToSettle")),
    ...attribute("monthlyFeeZar", num("monthlyFeeZar")),
    ...attribute("minLimitZar", num("minLimitZar")),
    ...attribute("maxLimitZar", num("maxLimitZar")),
    ...attribute("highlight", typeof item.highlight === "string" ? item.highlight : null),
    ...attribute("gpCopayZar", num("gpCopayZar")),
    ...attribute("specialistCopayZar", num("specialistCopayZar")),
    ...attribute("admissionCopayZar", num("admissionCopayZar")),
    ...attribute("dayToDayNote", typeof item.dayToDayNote === "string" ? item.dayToDayNote : null),
    ...attribute(
      "waitingPeriodNote",
      typeof item.waitingPeriodNote === "string" ? item.waitingPeriodNote : null,
    ),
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
  /**
   * Every row read for a product, in call order. One turn can price the
   * same product twice (monthly search, then the year plan) at different
   * inputs; a card is checked against the call that produced it, not
   * whichever row happened to be read first.
   */
  rowCandidates: Map<string, RateRow[]>;
  simulations: SimulationRow[];
  /** Every number that appeared anywhere in a tool result, in cents. */
  amounts: Set<number>;
  /** Tool caveat and assumption strings, normalised, that a CaveatsCard may copy. */
  caveats: Set<string>;
  /** Trend point labels a ChartCard may use, normalised. */
  trendLabels: Set<string>;
  calls: number;
}

function collect(node: unknown, grounding: Grounding, depth: number, fallback?: Category): void {
  if (depth > MAX_DEPTH || node === null || node === undefined) return;

  if (typeof node === "number") {
    if (Number.isFinite(node)) grounding.amounts.add(cents(node));
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) collect(item, grounding, depth + 1, fallback);
    return;
  }
  if (!isRecord(node)) return;

  const row = readRow(node, fallback);
  if (row) {
    const candidates = grounding.rowCandidates.get(row.productId) ?? [];
    if (candidates.length < 8) candidates.push(row);
    grounding.rowCandidates.set(row.productId, candidates);
    const existing = grounding.rows.get(row.productId);
    if (!existing) {
      grounding.rows.set(row.productId, row);
    } else {
      // The same product priced by a later tool in the turn (monthly search,
      // then the year plan) carries attributes the first row did not. Fill
      // only the gaps: price, provider, name and fine print stay with the
      // first row, so a later row cannot quietly rewrite them.
      for (const key of OFFER_GAP_FILL_KEYS) {
        const existingRecord = existing as unknown as Record<string, unknown>;
        const rowRecord = row as unknown as Record<string, unknown>;
        if (existingRecord[key] === undefined && rowRecord[key] !== undefined) {
          existingRecord[key] = rowRecord[key];
        }
      }
      if (existing.category === undefined && row.category !== undefined) {
        existing.category = row.category;
      }
    }
  }

  const simulation = readSimulation(node);
  if (simulation) grounding.simulations.push(simulation);

  if (typeof node.label === "string" && asNumber(node.balanceZar) !== null) {
    grounding.trendLabels.add(normalise(node.label));
  }

  for (const [key, value] of Object.entries(node)) {
    if ((key === "assumptions" || key === "caveats") && Array.isArray(value)) {
      for (const entry of value) {
        if (typeof entry === "string") grounding.caveats.add(normalise(entry));
      }
    }
    collect(value, grounding, depth + 1, fallback);
  }
}

/** The rate rows and figures a set of tool results backs. */
export function readGrounding(parts: readonly CheckPart[]): Grounding {
  const grounding: Grounding = {
    rows: new Map(),
    rowCandidates: new Map(),
    simulations: [],
    amounts: new Set(),
    caveats: new Set(),
    trendLabels: new Set(),
    calls: 0,
  };

  for (const part of parts) {
    if (!part.type.startsWith("tool-")) continue;
    const output = part.output ?? part.result;
    if (output === undefined || output === null) continue;
    grounding.calls += 1;
    // Tool results echo their arguments under `inputs`. Those values came from the
    // model, not from a rate table, so they are not evidence for a displayed figure:
    // otherwise an invented budget could be shown back as a "grounded" number.
    const evidence = isRecord(output)
      ? Object.fromEntries(Object.entries(output).filter(([key]) => key !== "inputs"))
      : output;
    collect(evidence, grounding, 0, categoryOfTool(part.type));
  }

  return grounding;
}

const rand = (amount: number): string => `R${amount.toLocaleString("en-ZA")}`;

/** A rand amount written in prose: R2 040, R1 207.50, R500. */
const RAND_IN_PROSE = /\bR\s?(\d{1,3}(?:[\s\u00A0\u202F]\d{3})+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)/g;

/** "2 040" -> 2040; "1 207,50" or "1 207.50" -> 1207.5. */
function proseRand(raw: string): number | null {
  return parseAmountText(raw.replace(/[\s\u00A0\u202F]/g, ""));
}

/**
 * Rand amounts in the assistant's own words that no tool result returned.
 *
 * A warning, never an error: prose is allowed to repeat a figure, do arithmetic
 * or echo the person's budget, and none of that should block a lock. But an
 * invented price should not pass unmentioned either.
 */
function untracedProse(
  parts: readonly CheckPart[],
  amounts: ReadonlySet<number>,
): { code: FindingCode; message: string }[] {
  const seen = new Set<number>();
  const found: { code: FindingCode; message: string }[] = [];
  for (const part of parts) {
    if (part.type !== "text" || typeof part.text !== "string") continue;
    for (const match of part.text.matchAll(RAND_IN_PROSE)) {
      const value = proseRand(match[1]);
      if (value === null) continue;
      const key = cents(value);
      if (amounts.has(key) || seen.has(key)) continue;
      seen.add(key);
      found.push({
        code: "untraced_prose",
        message: `The answer names ${rand(value)}, which no rate table returned. Check it is the person's own figure.`,
      });
    }
  }
  return found;
}

/** Checks every figure and label in a finished spec against the tool results of the same turn. */
export function verifySpec(
  spec: CheckSpec | null | undefined,
  parts: readonly CheckPart[],
): VerificationReport {
  const grounding = readGrounding(parts);
  // Repeats are flattened first, so a card inside a list is checked like any other.
  const expanded = spec ? expandSpec(spec) : { elements: {}, findings: [] };
  const elements: Record<string, CheckElement> = expanded.elements;
  const errors: Finding[] = [];
  const warnings: Finding[] = [];
  let figures = 0;
  let traced = 0;

  const record = (finding: Finding): void => {
    if (finding.severity === "error") errors.push(finding);
    else warnings.push(finding);
  };

  for (const finding of expanded.findings) record(finding);

  /** Counts one figure and reports it when no tool result carries that number. */
  const checkFigure = (
    element: string,
    label: string,
    value: number,
    productId?: string,
  ): boolean => {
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
      message: `${label} of ${rand(value)} is not in any tool result.`,
    });
    return false;
  };

  /** Any figure in displayed free text must be one a tool result returned. */
  const checkTextFigures = (key: string, text: unknown): void => {
    if (typeof text !== "string") return;
    for (const figure of readFigures(text)) checkFigure(key, "Figure", figure);
  };

  // Set only while checkOfferBody runs as a trial against one candidate row
  // (see checkOffer below); null in normal flow, where the merged row is used.
  let candidateRow: RateRow | null = null;

  const checkOfferBody = (
    key: string,
    props: Record<string, unknown>,
    requirePriceAndCatch: boolean,
  ): void => {
    const productId = typeof props.productId === "string" ? props.productId : "";
    const row = candidateRow ?? grounding.rows.get(productId);

    if (!row) {
      record({
        code: "unknown_product",
        severity: "error",
        element: key,
        ...(productId ? { productId } : {}),
        message: productId
          ? `Product "${productId}" is not in any tool result.`
          : "A product card has no rate-table reference, so its figures cannot be checked.",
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
          message: `${row.name} shows ${rand(price)} but the rate table row says ${rand(row.monthlyZar)}.`,
        });
      }
    } else if (requirePriceAndCatch) {
      // A priced card with no readable price is not a card that happens to skip the check:
      // the figure it would hero is either absent or written in a form no parser reads back
      // as the row's number, and either way the turn must not lock against it.
      figures += 1;
      record({
        code: "price_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `${row.name} shows no monthly price, but the rate table row says ${rand(row.monthlyZar)}.`,
      });
    }

    const provider = normalise(props.provider);
    if (provider !== normalise(row.provider)) {
      record({
        code: "provider_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `Provider "${String(props.provider ?? "(none)")}" does not match the source row, ${row.provider}.`,
      });
    }

    const name = props.name ?? props.productName;
    if (normalise(name) !== normalise(row.name)) {
      record({
        code: "name_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `Plan name "${String(name ?? "(none)")}" does not match the source row, ${row.name}.`,
      });
    }

    // The card's category is what the decision log counts and what a panel re-derives from,
    // so a medical premium labelled as a loan instalment is a real error, not a style choice.
    // Any stated category that is not the row's own — including a string that
    // is not a category at all — fails: only omission falls back to the row.
    if (props.category !== undefined && row.category && row.category !== props.category) {
      record({
        code: "category_mismatch",
        severity: "error",
        element: key,
        productId,
        message: `This card is labelled ${props.category}, but the rate table row is ${row.category}.`,
      });
    }

    // The highlight is displayed sales copy: it must be the row's own
    // highlight, never rewritten with a saving the table did not state.
    if (typeof props.highlight === "string" && props.highlight.trim() !== "") {
      if (row.highlight === undefined || normalise(props.highlight) !== normalise(row.highlight)) {
        record({
          code: "attribute_mismatch",
          severity: "error",
          element: key,
          productId,
          message:
            row.highlight === undefined
              ? `A highlight is shown for ${row.name}, but its rate table row carries none.`
              : `Highlight does not match the rate table row for ${row.name}.`,
        });
      }
    }

    // The catch is the legally material line on the card, so on priced cards its presence is
    // checked as strictly as its wording: missing, unreadable, or invented fine print fails,
    // whichever the row carries. ActionButtons carry no catch and are exempt (require flag).
    if (requirePriceAndCatch) {
      const shownCatch = typeof props.finePrintCatch === "string" ? props.finePrintCatch : null;
      // normalise("") === normalise("") is the one honest absence: an empty row catch shown
      // as an empty catch. Anything else — missing, unreadable, or differently worded — fails.
      if (shownCatch === null || normalise(shownCatch) !== normalise(row.finePrintCatch)) {
        record({
          code: "fine_print_mismatch",
          severity: "error",
          element: key,
          productId,
          message:
            shownCatch === null
              ? `The fine print for ${row.name} is missing, so the catch cannot be checked.`
              : "Fine print does not match the rate table row.",
        });
      }
    } else if (typeof props.finePrintCatch === "string" && props.finePrintCatch.trim() !== "") {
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

    // Structured attributes are copied too, so they are checked with the same
    // strictness as the price: a wrong excess or cover share is a wrong card.
    const formatAttribute = (prop: string, value: number): string =>
      prop === "monthsToSettle"
        ? `${value} months`
        : prop.endsWith("Pct")
          ? `${value}%`
          : rand(value);
    for (const { key: prop, label } of OFFER_NUMERIC_ATTRIBUTES) {
      if (!(prop in props) || isDynamic(props[prop])) continue;
      const shown = asNumber(props[prop]);
      const expected = (row as unknown as Record<string, number | undefined>)[prop];
      if (shown === null || expected === undefined || cents(shown) !== cents(expected)) {
        record({
          code: "attribute_mismatch",
          severity: "error",
          element: key,
          productId,
          message:
            expected === undefined
              ? `${label} is shown, but the rate table row for ${row.name} carries no ${label.toLowerCase()}.`
              : shown === null
                ? `${label} is not a number, but the rate table row says ${formatAttribute(prop, expected)}.`
                : `${label} shows ${formatAttribute(prop, shown)} but the rate table row says ${formatAttribute(prop, expected)}.`,
        });
      }
    }

    for (const { key: prop, label } of OFFER_STRING_ATTRIBUTES) {
      if (typeof props[prop] !== "string" || props[prop].trim() === "") continue;
      const expected = (row as unknown as Record<string, string | undefined>)[prop];
      if (expected === undefined || normalise(props[prop]) !== normalise(expected)) {
        record({
          code: "attribute_mismatch",
          severity: "error",
          element: key,
          productId,
          message:
            expected === undefined
              ? `${label} is shown for ${row.name}, but its rate table row carries none.`
              : `${label} does not match the rate table row for ${row.name}.`,
        });
      }
    }

    if (typeof props.tier === "string" && row.tier !== undefined) {
      if (normalise(props.tier) !== normalise(row.tier)) {
        record({
          code: "attribute_mismatch",
          severity: "error",
          element: key,
          productId,
          message: `Tier "${props.tier}" does not match the source row, ${row.tier}.`,
        });
      }
    }

    if (typeof props.withinBudget === "boolean") {
      if (row.withinBudget === undefined) {
        // No budget was given for this row, so a budget verdict on the card
        // would be inventing the person's budget for them.
        record({
          code: "attribute_mismatch",
          severity: "error",
          element: key,
          productId,
          message: `A budget flag is shown for ${row.name}, but no budget was given to measure it against.`,
        });
      } else if (props.withinBudget !== row.withinBudget) {
        record({
          code: "attribute_mismatch",
          severity: "error",
          element: key,
          productId,
          message: `Budget flag does not match the source row for ${row.name}.`,
        });
      }
    }
  };

  /**
   * A card is checked against the tool call that produced it. When one turn
   * priced the same product more than once (the monthly search and the year
   * plan, say), the first-read row cannot vouch for the second call's cards:
   * each candidate row is tried and the card carries the findings of the
   * row it matches best — a card matching no call still fails.
   */
  const checkOffer = (
    key: string,
    props: Record<string, unknown>,
    requirePriceAndCatch: boolean,
  ): void => {
    const productId = typeof props.productId === "string" ? props.productId : "";
    const candidates = grounding.rowCandidates.get(productId) ?? [];
    if (candidates.length <= 1) {
      checkOfferBody(key, props, requirePriceAndCatch);
      return;
    }
    interface Trial {
      errors: Finding[];
      warnings: Finding[];
      figures: number;
      traced: number;
    }
    let best: Trial | null = null;
    for (const candidate of candidates) {
      const snap = { errors: errors.length, warnings: warnings.length, figures, traced };
      candidateRow = candidate;
      checkOfferBody(key, props, requirePriceAndCatch);
      candidateRow = null;
      const trial: Trial = {
        errors: errors.slice(snap.errors),
        warnings: warnings.slice(snap.warnings),
        figures: figures - snap.figures,
        traced: traced - snap.traced,
      };
      errors.length = snap.errors;
      warnings.length = snap.warnings;
      figures = snap.figures;
      traced = snap.traced;
      if (
        !best ||
        trial.errors.length < best.errors.length ||
        (trial.errors.length === best.errors.length && trial.warnings.length < best.warnings.length)
      ) {
        best = trial;
      }
      if (best.errors.length === 0) break;
    }
    if (!best) {
      checkOfferBody(key, props, requirePriceAndCatch);
      return;
    }
    for (const finding of best.errors) record(finding);
    for (const finding of best.warnings) record(finding);
    figures += best.figures;
    traced += best.traced;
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
    const shortfall = isDynamic(props.annualShortfallZar)
      ? null
      : asNumber(props.annualShortfallZar);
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

    if (
      premium !== null &&
      shortfall !== null &&
      total !== null &&
      cents(total) !== cents(premium + shortfall)
    ) {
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
    const value =
      typeof props.value === "string"
        ? props.value
        : typeof props.value === "number"
          ? String(props.value)
          : "";
    // The typed twin of the display text: when present it is what the card
    // renders, so it is checked as a number and the legacy string is not
    // parsed. String-only metrics (older turns) keep the parsed check.
    const amount = isDynamic(props.amountZar) ? null : asNumber(props.amountZar);
    if (amount !== null) {
      checkFigure(key, "Figure", amount);
      checkTextFigures(key, props.hint);
      return;
    }
    for (const figure of readFigures(value)) checkFigure(key, "Figure", figure);
    checkTextFigures(key, props.hint);
  };

  const checkCaveats = (key: string, props: Record<string, unknown>): void => {
    const items = Array.isArray(props.items) ? props.items : [];
    for (const item of items) {
      if (typeof item !== "string") continue;
      if (!grounding.caveats.has(normalise(item))) {
        record({
          code: "untraced_caveat",
          severity: "error",
          element: key,
          message:
            "A caveat on this card was not returned by a rate table in this turn, so it cannot be shown as a table caveat.",
        });
      }
    }
  };

  const checkCompareTable = (key: string, props: Record<string, unknown>): void => {
    const ids = Array.isArray(props.productIds)
      ? props.productIds.filter((id): id is string => typeof id === "string")
      : [];
    const category = isCategory(props.category) ? props.category : null;
    if (ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length) {
      record({
        code: "compare_product_mismatch",
        severity: "error",
        element: key,
        message: "This comparison table must name between two and four different offers.",
      });
      return;
    }
    for (const productId of ids) {
      const row = grounding.rows.get(productId);
      figures += 1;
      if (!row || (category && row.category && row.category !== category)) {
        record({
          code: "compare_product_mismatch",
          severity: "error",
          element: key,
          productId,
          message: category
            ? `Offer "${productId}" is not a ${category} row in this turn, so it cannot enter this comparison table.`
            : `Offer "${productId}" is not in any tool result in this turn.`,
        });
      } else {
        traced += 1;
      }
    }
  };

  const checkQuoteCheck = (key: string, props: Record<string, unknown>): void => {
    // The card carries no figures or items of its own: the questions are
    // derived from the named product's declared gaps at render time. The
    // one checkable claim is the product itself, which must be a row this
    // turn priced, in the category the card states.
    const productId = typeof props.productId === "string" ? props.productId : null;
    const category = isCategory(props.category) ? props.category : null;
    const row = productId ? grounding.rows.get(productId) : undefined;
    figures += 1;
    if (!productId || !row || (category && row.category && row.category !== category)) {
      record({
        code: "unknown_product",
        severity: "error",
        element: key,
        ...(productId ? { productId } : {}),
        message: category
          ? `This checklist names "${productId ?? "nothing"}", which is not a ${category} row in this turn.`
          : `This checklist names "${productId ?? "nothing"}", which is not in any tool result in this turn.`,
      });
      return;
    }
    traced += 1;
  };
  const checkChart = (key: string, props: Record<string, unknown>): void => {
    // Every plotted point is a figure: it must be a number a tool result in
    // this turn carried (the balanceTrend series), checked point by point.
    const points = Array.isArray(props.points) ? props.points : [];
    if (points.length < 2 || points.length > 36) {
      record({
        code: "untraced_figure",
        severity: "error",
        element: key,
        message: "This chart must plot between two and 36 returned points.",
      });
      return;
    }
    const comparisonPoints = Array.isArray(props.comparisonPoints) ? props.comparisonPoints : [];
    if (
      comparisonPoints.length > 0 &&
      (comparisonPoints.length < 2 || comparisonPoints.length > 36)
    ) {
      record({
        code: "untraced_figure",
        severity: "error",
        element: key,
        message: "This chart's comparison must also plot between two and 36 returned points.",
      });
      return;
    }
    for (const point of [...points, ...comparisonPoints]) {
      if (!isRecord(point)) continue;
      if (typeof point.label === "string" && !grounding.trendLabels.has(normalise(point.label))) {
        record({
          code: "untraced_figure",
          severity: "error",
          element: key,
          message: `Chart label "${point.label}" was not returned by a rate table trend in this turn.`,
        });
      }
      if (isDynamic(point.valueZar)) continue;
      const value = asNumber(point.valueZar);
      if (value !== null) checkFigure(key, "Chart point", value);
    }
    checkTextFigures(key, props.title);
    checkTextFigures(key, props.subtitle);
    checkTextFigures(key, props.seriesLabel);
    checkTextFigures(key, props.caption);
  };

  const checkRefine = (key: string, props: Record<string, unknown>): void => {
    // A follow-up prompt is the person's next turn, written by the model: any
    // figure in it must be a figure this turn's tables returned.
    const prompt = typeof props.promptText === "string" ? props.promptText : "";
    for (const figure of readFigures(prompt)) checkFigure(key, "Figure", figure);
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
      if (value === null) continue;
      // With a matched row, each figure must be that row's figure (scheme pays is the
      // remainder), not merely a number that appears somewhere else in the turn.
      if (!source) {
        checkFigure(key, label, value);
        continue;
      }
      const expected =
        prop === "typicalCostZar"
          ? source.typicalCostZar
          : prop === "outOfPocketZar"
            ? source.outOfPocketZar
            : source.typicalCostZar - source.outOfPocketZar;
      figures += 1;
      if (cents(value) === cents(expected)) traced += 1;
      else {
        record({
          code: "untraced_figure",
          severity: "error",
          element: key,
          message: `${label} of ${rand(value)} does not match the simulation row for ${plan} (${rand(expected)}).`,
        });
      }
    }

    if (!isDynamic(props.outOfPocketSharePct)) {
      const share = asNumber(props.outOfPocketSharePct);
      if (share !== null) {
        if (!source) {
          checkFigure(key, "Your share", share);
        } else {
          const expected =
            Math.round((source.outOfPocketZar / source.typicalCostZar) * 10000) / 100;
          figures += 1;
          if (Math.round(share * 100) === Math.round(expected * 100)) traced += 1;
          else {
            record({
              code: "untraced_figure",
              severity: "error",
              element: key,
              message: `Your share of ${share}% does not match the simulation row for ${plan} (${expected}%).`,
            });
          }
        }
      }
    }
  };

  const checkGrid = (key: string, children: string[]): void => {
    const priced: { price: number; rank: number | null; category: string; type: string }[] = [];

    for (const childKey of children) {
      const child = elements[childKey];
      if (
        !child ||
        (!OFFER_CARD_TYPES.includes(child.type) &&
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
    if (priced.length === 0 || new Set(priced.map((row) => row.category)).size !== 1) return;
    if (new Set(priced.map((row) => row.type)).size !== 1) return;

    const unsorted = priced.some(
      (row, index) => index > 0 && row.price < priced[index - 1].price - 0.005,
    );
    if (unsorted) {
      record({
        code: "unsorted_grid",
        severity: "warning",
        element: key,
        message: "Cards are not sorted cheapest first.",
      });
    }

    // Every stated rank must be the card's price-order position. Ties may
    // take any rank inside their price group (the builder's stable sort
    // order is not the grid's), but a rank outside it — duplicated,
    // fractional, or on the wrong card — mislabels the order the grid shows.
    const indexed = priced.map((row, index) => ({ row, index }));
    const byPrice = [...indexed].sort((a, b) => a.row.price - b.row.price || a.index - b.index);
    // Repeat-expanded grids past screen-realistic sizes are already refused
    // as untraceable when over the expansion bound; price positions in a
    // truncated prefix are meaningless, so the rank loop only judges grids
    // a screen can actually show (no catalog category prices more).
    const seen = new Set<string>();
    for (const entry of priced.length <= 60 ? indexed : []) {
      if (entry.row.rank === null) continue;
      const group = byPrice.filter((other) => Math.abs(other.row.price - entry.row.price) <= 0.005);
      const expected = group.map((other) => byPrice.indexOf(other) + 1);
      const offence = `${entry.row.price}|${entry.row.rank}`;
      if (!expected.includes(entry.row.rank) && !seen.has(offence)) {
        seen.add(offence);
        record({
          code: "rank_mismatch",
          severity: "error",
          element: key,
          message: `A card priced at ${rand(entry.row.price)} carries rank ${entry.row.rank}, but its price position is ${expected.join(" or ")}.`,
        });
      }
    }
  };

  for (const [key, element] of Object.entries(elements)) {
    if (!element || typeof element.type !== "string") continue;
    const props = isRecord(element.props) ? element.props : {};

    if (defers(element)) {
      record({
        code: "untraceable_layout",
        severity: "error",
        element: key,
        message: "This card resolves its own values, so the rate table cannot trace them.",
      });
      continue;
    }

    if (
      OFFER_CARD_TYPES.includes(element.type) ||
      element.type === "ActionButton" ||
      element.type === "AnnualCostCard"
    ) {
      // Priced offers and the annual card must carry a readable price and the row's own
      // fine print; an ActionButton is a prompt, not a priced card, and may carry neither.
      checkOffer(key, props, element.type !== "ActionButton");
    }
    if (element.type === "AnnualCostCard") checkAnnual(key, props);
    else if (element.type === "MetricCard") checkMetric(key, props);
    else if (element.type === "ScenarioSimulatorCard") checkSimulation(key, props);
    else if (element.type === "SectionGrid") {
      checkGrid(key, element.children ?? []);
      checkTextFigures(key, props.title);
      checkTextFigures(key, props.subtitle);
    } else if (element.type === "CaveatsCard") {
      checkCaveats(key, props);
      checkTextFigures(key, props.title);
    } else if (element.type === "CompareTableCard") {
      checkCompareTable(key, props);
      checkTextFigures(key, props.title);
    } else if (element.type === "QuoteCheckCard") checkQuoteCheck(key, props);
    else if (element.type === "RefineButton") checkRefine(key, props);
    else if (element.type === "ChartCard") checkChart(key, props);
    else if (element.type === "IntakeCard") {
      // An intake card carries no figures by rule; any figure in its text
      // must still trace to a tool result from this turn.
      checkTextFigures(key, props.title);
      checkTextFigures(key, props.intro);
    } else if (element.type === "UnavailableCard") {
      checkTextFigures(key, props.title);
      checkTextFigures(key, props.reason);
      checkTextFigures(key, props.canStill);
      checkTextFigures(key, props.nextStep);
    } else if (element.type === "ActionButton") {
      checkTextFigures(key, props.label);
    }
  }

  if (grounding.calls > 0) {
    for (const finding of untracedProse(parts, grounding.amounts)) {
      record({ ...finding, severity: "warning", element: "prose" });
    }
  }

  return { ok: errors.length === 0, figures, traced, calls: grounding.calls, errors, warnings };
}
