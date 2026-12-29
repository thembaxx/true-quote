import { z } from "zod";
import { assetIdentity, amount, key, policyPrice } from "@/lib/insurers/personal-lines";
import { premiumCost } from "./insurance";

// No provider transport or live-offer conversion in this module. Synthetic
// schedules require explicit evidence for the full year, including all fees.
const excess = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("fixed"), cents: amount }),
  z.strictObject({
    kind: z.literal("percentage"),
    basis: z.enum(["insured", "loss"]),
    basisPoints: z.number().int().positive().max(10000),
    minCents: amount,
    maxCents: amount.nullable(),
  }),
]);

const terms = assetIdentity
  .extend({
    sumInsuredCents: amount.positive(),
    valuation: z.enum([
      "retail",
      "market",
      "trade",
      "agreed",
      "rebuild",
      "replacement",
      "first_loss",
    ]),
    perils: z.array(key).min(1).max(50),
    // Same code only for reviewed equivalent exclusions, limits, security
    // conditions and optional benefits. Do not use a provider's product name.
    termsKey: key,
    excesses: z
      .array(
        z.strictObject({
          peril: key,
          stacking: z.enum(["sum", "highest"]),
          components: z.array(excess).min(1).max(10),
        }),
      )
      .max(50),
  })
  .superRefine((t, ctx) => {
    const bases = {
      car: ["retail", "market", "trade", "agreed"],
      building: ["rebuild"],
      contents: ["replacement", "first_loss"],
    };
    if (
      !bases[t.kind].includes(t.valuation) ||
      new Set(t.perils).size !== t.perils.length ||
      new Set(t.excesses.map((e) => e.peril)).size !== t.excesses.length ||
      t.excesses.some(
        (e) =>
          !t.perils.includes(e.peril) ||
          e.components.some(
            (c) => c.kind === "percentage" && c.maxCents !== null && c.maxCents < c.minCents,
          ),
      )
    )
      ctx.addIssue({ code: "custom", message: "Invalid asset terms" });
  });

const billing = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("monthly") }),
  z.strictObject({ kind: z.literal("annual") }),
  // Each dated amount is a complete instalment. The first matches the
  // reconciled receipt. Only separately documented upfront costs sit outside.
  z.strictObject({
    kind: z.literal("schedule"),
    completeYear: z.literal(true),
    payments: z
      .array(z.strictObject({ day: z.number().int().min(0).max(365), cents: amount }))
      .min(1)
      .max(366),
  }),
]);

export const personalLinesPolicy = z.strictObject({
  issuer: key,
  reference: key,
  riskRevision: key,
  start: z.iso.date(),
  issuedAt: z.number().int().nonnegative(),
  expiresAt: z.number().int().positive(),
  price: policyPrice,
  billing,
  upfrontCents: amount,
  assets: z.array(terms).min(1).max(50),
  // Confirmed rule for more than one affected asset in this policy.
  incidentRule: z.enum(["per_asset", "highest"]).nullable(),
});
const request = z.strictObject({
  riskRevision: key,
  start: z.iso.date(),
  assets: z.array(assetIdentity).min(1).max(50),
  incident: z
    .strictObject({
      peril: key,
      affected: z
        .array(z.strictObject({ assetId: key, lossCents: amount.positive().optional() }))
        .min(1)
        .max(50),
    })
    .optional(),
});
const selection = z.array(personalLinesPolicy).min(1).max(50);

export type PersonalLinesPolicy = z.infer<typeof personalLinesPolicy>;
export type PersonalLinesRequest = z.infer<typeof request>;
type Terms = z.infer<typeof terms>;
type Incident = NonNullable<PersonalLinesRequest["incident"]>;

export function firstYearCost(p: PersonalLinesPolicy) {
  const { billing, price } = p;
  if (billing.kind !== "schedule")
    return premiumCost(price.totalCents, billing.kind === "annual").annual + p.upfrontCents;
  const start = new Date(p.start);
  const end = new Date(p.start);
  end.setUTCFullYear(start.getUTCFullYear() + 1);
  const days = (end.getTime() - start.getTime()) / 86400000;
  if (
    billing.payments[0].cents !== price.totalCents ||
    billing.payments.some(
      (x, i) => x.day >= days || (i > 0 && x.day <= billing.payments[i - 1].day),
    )
  )
    return null;
  return billing.payments.reduce((sum, x) => sum + x.cents, p.upfrontCents);
}

function combine(charges: number[], highest: boolean) {
  return highest ? Math.max(...charges) : charges.reduce((a, b) => a + b, 0);
}

function incidentCost(p: PersonalLinesPolicy, incident: Incident) {
  const charges: number[] = [];
  for (const asset of p.assets) {
    const hit = incident.affected.find((h) => h.assetId === asset.assetId);
    if (!hit) continue;
    const rule = asset.excesses.find((e) => e.peril === incident.peril);
    if (!rule) return null;
    const fees = [];
    for (const component of rule.components) {
      if (component.kind === "fixed") {
        fees.push(component.cents);
        continue;
      }
      const base = component.basis === "loss" ? hit.lossCents : asset.sumInsuredCents;
      if (base === undefined) return null;
      const fraction = Math.round((base * component.basisPoints) / 10000);
      fees.push(Math.min(component.maxCents ?? Infinity, Math.max(component.minCents, fraction)));
    }
    charges.push(combine(fees, rule.stacking === "highest"));
  }
  if (charges.length > 1 && !p.incidentRule) return null;
  return combine(charges, p.incidentRule === "highest" && charges.length > 0);
}

function blocked(reason: string) {
  return { status: "unavailable" as const, reason };
}

function portfolio(policies: PersonalLinesPolicy[], asked: PersonalLinesRequest, now: number) {
  const covered = new Map<string, Terms>();
  const policiesSeen = new Set<string>();
  let annualCents = 0;
  let excessCents: number | null = asked.incident ? 0 : null;
  for (const p of policies) {
    const id = JSON.stringify([p.issuer, p.reference]);
    if (policiesSeen.has(id)) return blocked("duplicate_policy");
    policiesSeen.add(id);
    if (p.start !== asked.start || p.riskRevision !== asked.riskRevision)
      return blocked("different_risk");
    if (p.issuedAt > now || p.expiresAt <= now) return blocked("not_current");
    if (p.assets.length !== p.price.items.length) return blocked("item_mismatch");
    for (const a of p.assets) {
      if (
        covered.has(a.assetId) ||
        !p.price.items.some((i) => i.assetId === a.assetId && i.kind === a.kind)
      )
        return blocked("item_mismatch");
      covered.set(a.assetId, a);
    }
    const annual = firstYearCost(p);
    if (annual === null || !Number.isSafeInteger(annualCents + annual))
      return blocked("invalid_schedule");
    annualCents += annual;
    if (asked.incident && excessCents !== null) {
      const charge = incidentCost(p, asked.incident);
      excessCents = charge === null ? null : excessCents + charge;
    }
  }
  if (
    covered.size !== asked.assets.length ||
    asked.assets.some((a) => covered.get(a.assetId)?.kind !== a.kind)
  )
    return blocked("incomplete_selection");
  const withExcessCents = excessCents === null ? null : annualCents + excessCents;
  if (withExcessCents !== null && !Number.isSafeInteger(withExcessCents))
    return blocked("overflow");
  return {
    status: "priced" as const,
    covered,
    cost: {
      annualCents,
      monthlyEquivalentCents: Math.round(annualCents / 12),
      excessCents,
      withExcessCents,
    },
  };
}

function equivalent(a: Terms, b: Terms) {
  return (
    a.valuation === b.valuation &&
    a.sumInsuredCents === b.sumInsuredCents &&
    a.termsKey === b.termsKey &&
    a.perils.length === b.perils.length &&
    a.perils.every((p) => b.perils.includes(p))
  );
}

/** Compare two complete synthetic selections, never individual bundle rows.
 * Positive differences mean B costs more. No payout or market rank is implied. */
export function comparePersonalLines(
  input: PersonalLinesRequest,
  left: PersonalLinesPolicy[],
  right: PersonalLinesPolicy[],
  now: number,
) {
  const req = request.safeParse(input),
    a = selection.safeParse(left),
    b = selection.safeParse(right);
  if (!req.success || !a.success || !b.success || !Number.isSafeInteger(now))
    return blocked("invalid_input");
  const ids = new Set(req.data.assets.map((x) => x.assetId));
  const affected = req.data.incident?.affected ?? [];
  if (
    ids.size !== req.data.assets.length ||
    new Set(affected.map((x) => x.assetId)).size !== affected.length ||
    affected.some((x) => !ids.has(x.assetId))
  )
    return blocked("invalid_request");
  const first = portfolio(a.data, req.data, now),
    second = portfolio(b.data, req.data, now);
  if (first.status === "unavailable") return first;
  if (second.status === "unavailable") return second;
  for (const [id, asset] of first.covered) {
    const other = second.covered.get(id);
    if (!other || !equivalent(asset, other)) return blocked("different_cover");
  }
  const A = first.cost,
    B = second.cost;
  return {
    status: "simulation" as const,
    displayEligible: false as const,
    A,
    B,
    annualDifferenceCents: B.annualCents - A.annualCents,
    withExcessDifferenceCents:
      A.withExcessCents === null || B.withExcessCents === null
        ? null
        : B.withExcessCents - A.withExcessCents,
  };
}

/** Only for an explicit average clause, before excesses or other adjustments. */
export function proportionalLossCents(loss: number, insured: number, replacement: number) {
  if (
    ![loss, insured, replacement].every((v) => amount.positive().safeParse(v).success) ||
    loss > replacement
  )
    throw Error("Check the loss, cover and replacement cost.");
  if (insured >= replacement) return loss;
  // The product of two cent amounts can exceed Number.MAX_SAFE_INTEGER.
  return Number(
    (2n * BigInt(loss) * BigInt(insured) + BigInt(replacement)) / (2n * BigInt(replacement)),
  );
}
