import { z } from "zod";
import { premiumCost } from "@/lib/engine/insurance";

// Only quote-only test adapters belong here. Real offers require a separate
// authorised path, risk questionnaire, retention policy and terms verification.
const cents = z.number().int().positive().max(10_000_000_000);
const option = z.strictObject({
  reference: z.string().min(1).max(160),
  revision: z.string().min(1).max(160),
  issuedAt: z.number().int().nonnegative().max(8640000000000000),
  expiresAt: z.number().int().positive().max(8640000000000000),
  currency: z.literal("ZAR"),
  premiumCents: cents,
  coverCents: cents,
  frequency: z.enum(["monthly", "annual"]),
  // Never project a partner-provided string. New coverage codes need review.
  coverage: z.enum(["theft_only", "theft_and_comprehensive"]).optional(),
  baseCents: z.number().int().nonnegative().optional(),
});

// Some create receipts omit metadata. Only retrieval can supply missing fields.
const receipt = option.partial({ revision: true, currency: true, frequency: true });
type Option = z.infer<typeof option>;
export interface SandboxAdapter {
  id: string;
  scenario: string;
  create(signal: AbortSignal): Promise<z.infer<typeof receipt>[]>;
  retrieve(reference: string, signal: AbortSignal): Promise<Option>;
}

export class QuoteFailure extends Error {
  constructor(
    code:
      | "upstream"
      | "timeout"
      | "invalid_response"
      | "expired"
      | "mismatch"
      | "no_options"
      | "unavailable",
  ) {
    super(code);
    this.code = code;
  }
  readonly code: string;
}

function validate<T extends typeof receipt | typeof option>(
  schema: T,
  value: unknown,
  now: number,
): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (
    !parsed.success ||
    parsed.data.issuedAt > now + 60_000 ||
    parsed.data.expiresAt <= parsed.data.issuedAt
  )
    throw new QuoteFailure("invalid_response");
  if (parsed.data.expiresAt <= now) throw new QuoteFailure("expired");
  return parsed.data as z.infer<T>;
}

// Request-scoped reconciliation. No endpoint accepts an arbitrary insurer reference.
// Never expose raw packages, keys, input data or an identifier usable as a live quote.
export async function runSandbox(
  adapter: SandboxAdapter,
  signal: AbortSignal,
  now: () => number = Date.now,
) {
  signal.throwIfAborted();
  const created = await adapter.create(signal);
  if (!created.length) throw new QuoteFailure("no_options");
  if (created.length > 8) throw new QuoteFailure("invalid_response");
  const options = created.map((o) => validate(receipt, o, now()));
  if (new Set(options.map((o) => o.reference)).size !== options.length)
    throw new QuoteFailure("invalid_response");
  const results = [];
  for (const expected of options) {
    signal.throwIfAborted();
    const actual = validate(option, await adapter.retrieve(expected.reference, signal), now());
    if (
      option
        .keyof()
        .options.some((key) => expected[key] !== undefined && actual[key] !== expected[key])
    )
      throw new QuoteFailure("mismatch");
    // This is premium arithmetic only. No excess or claim cost is known.
    const { annual, monthly } = premiumCost(actual.premiumCents, actual.frequency === "annual");
    results.push({
      option: results.length + 1,
      ...(actual.coverage ? { coverage: actual.coverage, excessStatus: "unknown" as const } : {}),
      currency: actual.currency,
      frequency: actual.frequency,
      premiumCents: actual.premiumCents,
      coverCents: actual.coverCents,
      monthlyEquivalentCents: monthly,
      annualPremiumCents: annual,
      issuedAt: new Date(actual.issuedAt).toISOString(),
      expiresAt: new Date(actual.expiresAt).toISOString(),
    });
  }
  signal.throwIfAborted();
  if (options.some((o) => o.expiresAt <= now())) throw new QuoteFailure("expired");
  return {
    environment: "sandbox" as const,
    provider: adapter.id,
    scenario: adapter.scenario,
    status: "test_only" as const,
    options: results,
  };
}
