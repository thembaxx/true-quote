import { z } from "zod";
import { QuoteFailure, type SandboxAdapter } from "./gateway";
import { quotePackage, rootTransport } from "./root";

// Fixed OpenAPI v1.0.1 example. Neither the module nor the device comes from chat.
const device = { type: "root_gadgets", model_name: "iPhone 6s 64GB LTE" } as const;
const coverage = {
  "Theft + comprehensive": "theft_and_comprehensive",
  "Theft only": "theft_only",
} as const;
const full = quotePackage.extend({
  package_name: z.enum(["Theft + comprehensive", "Theft only"]),
  base_premium: z.number().int().nonnegative(),
  module: z.object({ type: z.literal(device.type), make: z.literal("Apple"), model: z.string() }),
  input_data: z
    .object({ type: z.literal(device.type).optional(), model_name: z.string().optional() })
    .optional(),
});
// Root's published create example lacks these three keys. Never substitute
// defaults or take them from a different package in the same response.
const initial = full.partial({
  currency: true,
  billing_frequency: true,
  product_module_definition_id: true,
});

function normalize(q: z.infer<typeof initial>) {
  const matches = (name: string) => name.toLowerCase() === device.model_name.toLowerCase();
  if (
    !matches(q.module.model) ||
    (q.input_data?.model_name !== undefined && !matches(q.input_data.model_name))
  )
    throw new QuoteFailure("mismatch");
  const issuedAt = Date.parse(q.created_at);
  return {
    reference: q.quote_package_id,
    issuedAt,
    expiresAt: issuedAt + 7 * 86400000,
    premiumCents: q.suggested_premium,
    baseCents: q.base_premium,
    coverCents: q.sum_assured,
    coverage: coverage[q.package_name],
    revision: q.product_module_definition_id,
    currency: q.currency,
    frequency: q.billing_frequency,
  };
}

type RequestPackage = ReturnType<typeof rootTransport>;
export function gadgetAdapter(request: RequestPackage): SandboxAdapter {
  return {
    id: "root",
    scenario: "gadget-v1",
    async create(signal) {
      const parsed = z
        .array(initial)
        .max(8)
        .safeParse(await request(signal));
      if (!parsed.success) throw new QuoteFailure("invalid_response");
      const options = parsed.data.map(normalize);
      if (new Set(options.map((o) => o.coverage)).size !== options.length)
        throw new QuoteFailure("invalid_response");
      return options;
    },
    async retrieve(reference, signal) {
      const parsed = full.safeParse(await request(signal, reference));
      if (!parsed.success) throw new QuoteFailure("invalid_response");
      const q = parsed.data;
      return {
        ...normalize(q),
        revision: q.product_module_definition_id,
        currency: q.currency,
        frequency: q.billing_frequency,
      };
    },
  };
}

export function rootGadgetSandbox(): SandboxAdapter {
  if (process.env.ROOT_GADGET_SANDBOX_ENABLED !== "1") throw new QuoteFailure("unavailable");
  // "live" selects the module version on the pinned sandbox host, never production.
  return gadgetAdapter(rootTransport(device, "live"));
}
