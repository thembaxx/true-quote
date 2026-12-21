import { readRand } from "../entry-values";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { eventShareCents } from "./medical";
import { toCents, toZar } from "./money";

export const MAX_GP_VISITS = 24;

export function monthlyGap(monthly: number, input: string) {
  const amount = readRand(input);
  if (amount === null || !Number.isFinite(monthly) || monthly < 0) return null;
  return toZar(toCents(monthly) - toCents(amount));
}

type Premium = { productId: string; monthlyZar: number; category: string };

function gpCost(row: Premium) {
  if (row.category !== "medical" || !Number.isFinite(row.monthlyZar) || row.monthlyZar <= 0)
    return null;
  const plan = MEDICAL_PLANS.find((p) => p.id === row.productId);
  if (!plan) return null;
  const perVisit = eventShareCents(plan, "gp_visit");
  const annual = toCents(row.monthlyZar) * 12;
  return (visits: number) => annual + visits * perVisit;
}

export function gpBreakdown(offer: Premium, visits: number) {
  const price = gpCost(offer);
  if (!price || !Number.isInteger(visits) || visits < 0 || visits > MAX_GP_VISITS) return null;
  return { premium: toZar(price(0)), care: toZar(price(visits) - price(0)) };
}

// Compare whole visits. A tie is not a change in the cheaper plan.
export function compareGp(a: Premium, b: Premium, visits: number) {
  if (
    !Number.isInteger(visits) ||
    visits < 0 ||
    visits > MAX_GP_VISITS ||
    a.productId === b.productId
  )
    return null;
  const first = gpCost(a),
    second = gpCost(b);
  if (!first || !second) return null;
  let tie: number | null = null,
    switchAt: number | null = null;
  const initial = Math.sign(first(0) - second(0));
  for (let i = 0; i <= MAX_GP_VISITS; i++) {
    const direction = Math.sign(first(i) - second(i));
    if (!direction && tie === null) tie = i;
    if (initial && direction === -initial) {
      switchAt = i;
      break;
    }
  }
  return {
    first: toZar(first(visits)),
    second: toZar(second(visits)),
    tie,
    switchAt,
    initiallyHigher: initial > 0 ? a.productId : initial < 0 ? b.productId : null,
    identical: first(0) === second(0) && first(1) === second(1),
  };
}

/** Signed annual gap at each whole visit count, with a shared zero baseline. */
export function visitCurve(a: Premium, b: Premium) {
  const first = gpCost(a),
    second = gpCost(b);
  if (!first || !second || a.productId === b.productId) return null;
  return Array.from({ length: MAX_GP_VISITS + 1 }, (_, i) => toZar(first(i) - second(i)));
}
