import { Buffer } from "node:buffer";
import { z } from "zod";
import { readJsonWithLimit } from "@/lib/request-guard";
import { QuoteFailure, type SandboxAdapter } from "./gateway";

const endpoint = "https://sandbox.rootplatform.com/v1/insurance/quotes";
const week = 7 * 24 * 60 * 60 * 1000;

// Root Workbench's synthetic quote.json. The customer cannot supply fields,
// choose a module, set an endpoint or issue a policy.
const example = {
  cover_amount: 10000000,
  cardio_fitness_level: "couch_potato",
  age: 40,
  smoker: false,
  early_warning_network_benefit: true,
  extraction_benefit: true,
} as const;

export const quotePackage = z.object({
  quote_package_id: z.string().uuid(),
  product_module_definition_id: z.string().uuid(),
  module: z.object({ type: z.string() }),
  created_at: z.iso.datetime({ offset: true }),
  currency: z.literal("ZAR"),
  billing_frequency: z.literal("monthly"),
  sum_assured: z.number().int().positive(),
  suggested_premium: z.number().int().positive(),
});

// Strip the rest of the response including restricted_data and input_data.
// Root documents suggested_premium in monthly cents, even though some
// products support other billing periods. Require a separate mapping for those.
export function rootOption(raw: unknown, moduleId: string) {
  const parsed = quotePackage.safeParse(raw);
  if (!parsed.success) throw new QuoteFailure("invalid_response");
  const q = parsed.data;
  if (q.module.type !== moduleId) throw new QuoteFailure("mismatch");
  const issuedAt = Date.parse(q.created_at);
  return {
    reference: q.quote_package_id,
    revision: q.product_module_definition_id,
    issuedAt,
    expiresAt: issuedAt + week,
    currency: q.currency,
    premiumCents: q.suggested_premium,
    coverCents: q.sum_assured,
    frequency: q.billing_frequency,
  };
}

export function rootTransport(payload: Record<string, unknown>, version: "draft" | "live") {
  const key = process.env.ROOT_SANDBOX_API_KEY;
  if (!key || /[:\s]/.test(key)) throw new QuoteFailure("unavailable");
  return async function request(signal: AbortSignal, reference?: string) {
    if (reference !== undefined && !z.string().uuid().safeParse(reference).success)
      throw new QuoteFailure("invalid_response");
    const res = await fetch(
      reference ? endpoint + "/" + reference : endpoint + "?version=" + version,
      {
        method: reference ? "GET" : "POST",
        headers: {
          authorization: "Basic " + Buffer.from(key + ":").toString("base64"),
          accept: "application/json",
          "content-type": "application/json",
        },
        body: reference ? undefined : JSON.stringify(payload),
        signal,
        redirect: "error",
        cache: "no-store",
      },
    );
    if (!res.ok || !/^application\/json\b/i.test(res.headers.get("content-type") ?? "")) {
      await res.body?.cancel();
      throw new QuoteFailure(res.ok ? "invalid_response" : "upstream");
    }
    const data = await readJsonWithLimit(res, 128 * 1024);
    if (data.status !== "ok") throw new QuoteFailure("invalid_response");
    return data.value;
  };
}

export function rootSandbox(): SandboxAdapter {
  const moduleId = process.env.ROOT_SANDBOX_MODULE;
  if (!moduleId || !/^[a-zA-Z0-9_-]{1,100}$/.test(moduleId)) throw new QuoteFailure("unavailable");
  const request = rootTransport({ type: moduleId, ...example }, "draft");
  return {
    id: "root",
    scenario: "workbench-demo-v1",
    async create(signal) {
      const raw = await request(signal);
      if (!Array.isArray(raw)) throw new QuoteFailure("invalid_response");
      return raw.map((item) => {
        const option = rootOption(item, moduleId);
        if (option.coverCents !== example.cover_amount) throw new QuoteFailure("mismatch");
        return option;
      });
    },
    async retrieve(reference, signal) {
      return rootOption(await request(signal, reference), moduleId);
    },
  };
}
