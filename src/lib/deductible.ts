import { formatZar } from "@/lib/engine/money";

export type DeductibleKind = "excess" | "copay";
export type DeductibleSort = "default" | "deductible-asc" | "deductible-desc" | "price-asc";

export interface DeductibleEntry {
  id?: string;
  excessZar?: number;
  admissionCopayZar?: number;
  monthlyZar?: number;
}

export interface DeductibleThreshold {
  maxZar: number;
  label: string;
  count: number;
}

export interface DeductibleMeta {
  kind: DeductibleKind;
  label: string;
  shortLabel: string;
  filterLabel: string;
  detailLabel: string;
  thresholds: DeductibleThreshold[];
  unpublishedCount: number;
  totalCount: number;
}

function finiteNonNegative(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** Return the published deductible figure for a card under the chosen family metric. */
export function deductibleValueFor(
  entry: DeductibleEntry,
  kind: DeductibleKind,
): number | undefined {
  return kind === "excess"
    ? finiteNonNegative(entry.excessZar)
    : finiteNonNegative(entry.admissionCopayZar);
}

/**
 * Derive deductible filter and sort metadata from the actual published card
 * figures. Returns null when fewer than two options publish values or when
 * every published value is identical (for example, Term Life plans at R0).
 */
export function deriveDeductibleMeta(entries: readonly DeductibleEntry[]): DeductibleMeta | null {
  if (entries.length < 2) return null;

  const excessValues = entries
    .map((entry) => finiteNonNegative(entry.excessZar))
    .filter((v): v is number => v !== undefined);
  const copayValues = entries
    .map((entry) => finiteNonNegative(entry.admissionCopayZar))
    .filter((v): v is number => v !== undefined);

  let kind: DeductibleKind | null = null;
  let published: number[] = [];

  if (excessValues.length >= 2 && new Set(excessValues).size >= 2) {
    kind = "excess";
    published = excessValues;
  } else if (copayValues.length >= 2 && new Set(copayValues).size >= 2) {
    kind = "copay";
    published = copayValues;
  } else {
    return null;
  }

  const distinct = [...new Set(published)].sort((a, b) => a - b);
  // Every threshold below the maximum narrows the visible set; if some cards
  // omit the figure (medical co-payments), include the maximum too so users
  // can filter to published-only limits.
  const unpublishedCount = entries.length - published.length;
  const candidateLimits = unpublishedCount > 0 ? distinct : distinct.slice(0, -1);

  // Keep the chip row compact on mobile: cap at 4 useful cutoffs while always
  // preserving the lowest and highest narrowing cutoffs.
  let chosenLimits = candidateLimits;
  if (candidateLimits.length > 4) {
    const picked = new Set<number>([
      candidateLimits[0],
      candidateLimits[Math.floor((candidateLimits.length - 1) / 3)],
      candidateLimits[Math.floor(((candidateLimits.length - 1) * 2) / 3)],
      candidateLimits[candidateLimits.length - 1],
    ]);
    chosenLimits = candidateLimits.filter((limit) => picked.has(limit));
  }

  const thresholds: DeductibleThreshold[] = chosenLimits.map((maxZar) => ({
    maxZar,
    label: maxZar === 0 ? "R0" : `Up to ${formatZar(maxZar)}`,
    count: published.filter((value) => value <= maxZar).length,
  }));

  if (thresholds.length === 0) return null;

  if (kind === "excess") {
    return {
      kind,
      label: "Excess",
      shortLabel: "excess",
      filterLabel: "Filter by excess limit",
      detailLabel: "excess per claim",
      thresholds,
      unpublishedCount,
      totalCount: entries.length,
    };
  }

  return {
    kind,
    label: "Hospital co-payment",
    shortLabel: "co-payment",
    filterLabel: "Filter by hospital co-payment limit",
    detailLabel: "upfront admission co-payment",
    thresholds,
    unpublishedCount,
    totalCount: entries.length,
  };
}

/** Build the ordered sort options tailored to the active deductible term. */
export function deductibleSortOptions(
  kind: DeductibleKind,
): { value: DeductibleSort; label: string }[] {
  const term = kind === "excess" ? "excess" : "co-payment";
  return [
    { value: "default", label: "Default order" },
    { value: "deductible-asc", label: `Lowest ${term} first` },
    { value: "deductible-desc", label: `Highest ${term} first` },
    { value: "price-asc", label: "Lowest price first" },
  ];
}

/**
 * Compare two entries by the chosen sort mode. Unpublished deductible values
 * always sink to the end so missing figures are never misrepresented as R0.
 */
export function compareByDeductibleSort(
  a: DeductibleEntry,
  b: DeductibleEntry,
  sort: DeductibleSort,
  kind: DeductibleKind,
): number {
  if (sort === "default") return 0;
  if (sort === "price-asc") {
    const ap =
      typeof a.monthlyZar === "number" && Number.isFinite(a.monthlyZar)
        ? a.monthlyZar
        : Number.POSITIVE_INFINITY;
    const bp =
      typeof b.monthlyZar === "number" && Number.isFinite(b.monthlyZar)
        ? b.monthlyZar
        : Number.POSITIVE_INFINITY;
    return ap - bp;
  }
  const av = deductibleValueFor(a, kind);
  const bv = deductibleValueFor(b, kind);
  if (av === undefined && bv === undefined) return 0;
  if (av === undefined) return 1;
  if (bv === undefined) return -1;
  if (av === bv) {
    const ap =
      typeof a.monthlyZar === "number" && Number.isFinite(a.monthlyZar)
        ? a.monthlyZar
        : Number.POSITIVE_INFINITY;
    const bp =
      typeof b.monthlyZar === "number" && Number.isFinite(b.monthlyZar)
        ? b.monthlyZar
        : Number.POSITIVE_INFINITY;
    return ap - bp;
  }
  return sort === "deductible-asc" ? av - bv : bv - av;
}
