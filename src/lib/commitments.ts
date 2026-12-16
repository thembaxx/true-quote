import type { InlineOffer } from "./inline-result";
import { toCents, toZar } from "./engine/money";
import { productLabel } from "./categories";
export type Commitment = { id: string; offer: InlineOffer; number: number };
export function combinations(items: Commitment[], budget: number, other: number, reserve: number) {
  if (
    !items.length ||
    items.length > 6 ||
    ![budget, other, reserve].every((n) => Number.isFinite(n) && n >= 0 && n <= 100_000_000)
  )
    return [];
  const groups = new Map<string, Commitment[]>();
  const ids = new Set<string>();
  for (const item of items) {
    const o = item.offer;
    if (
      !o.finePrintCatch?.trim() ||
      !Number.isFinite(o.monthlyZar) ||
      o.monthlyZar < 0 ||
      o.monthlyZar > 100_000_000 ||
      ids.has(item.id)
    )
      return [];
    ids.add(item.id);
    const key = productLabel(o.category, o.productId);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  let sets: Commitment[][] = [[]];
  for (const choices of groups.values())
    sets = sets.flatMap((set) => choices.map((c) => [...set, c]));
  return sets
    .map((set) => {
      const payments = set.reduce((sum, c) => sum + toCents(c.offer.monthlyZar), 0);
      const total = payments + toCents(other) + toCents(reserve);
      return {
        set,
        payments: toZar(payments),
        total: toZar(total),
        left: toZar(toCents(budget) - total),
      };
    })
    .sort((a, b) => a.total - b.total);
}
