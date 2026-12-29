import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/insurance/quotes/route";
import { runSandbox } from "@/lib/insurers/gateway";
import { rootOption } from "@/lib/insurers/root";
import { exerciseProvider } from "@/lib/insurers/registry";

const operator = randomUUID();
const apiKey = randomUUID();
const moduleId = "dinosure_demo";
const auth = "Bearer " + operator;
const url = "https://sandbox.rootplatform.com/v1/insurance/quotes";
const send = vi.fn<typeof fetch>();
const request = () => ({
  provider: "root",
  scenario: "workbench-demo-v1",
  requestId: randomUUID(),
  confirmSyntheticTest: true,
});
function call(data: unknown = request(), authorization = auth, origin = "http://localhost") {
  return POST(
    new Request("http://localhost/api/insurance/quotes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization,
        origin,
        "x-forwarded-for": "192.0.2." + client,
      },
      body: JSON.stringify(data),
    }),
  );
}
function sample() {
  return {
    quote_package_id: randomUUID(),
    product_module_definition_id: randomUUID(),
    module: { type: moduleId },
    created_at: new Date(Date.now() - 1000).toISOString(),
    sum_assured: 10000000,
    base_premium: 14999,
    suggested_premium: 18749,
    billing_frequency: "monthly",
    currency: "ZAR",
    restricted_data: { private: "restricted" },
    input_data: { secret: "hidden" },
    package_name: "never echo upstream text",
  };
}
let client = 0;
beforeEach(() => {
  client++;
  vi.stubGlobal("fetch", send);
  vi.stubEnv("INSURANCE_SANDBOX_ENABLED", "1");
  vi.stubEnv("INSURANCE_SANDBOX_TOKEN", operator);
  vi.stubEnv("ROOT_SANDBOX_API_KEY", apiKey);
  vi.stubEnv("ROOT_SANDBOX_MODULE", moduleId);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-29T10:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  send.mockReset();
});

it("requires explicit operator authorisation and rejects extra answers before any dispatch", async () => {
  vi.stubEnv("INSURANCE_SANDBOX_ENABLED", "0");
  expect((await call()).status).toBe(404);
  vi.stubEnv("INSURANCE_SANDBOX_ENABLED", "1");
  expect((await call(request(), "Bearer " + randomUUID())).status).toBe(401);
  expect((await call(request(), auth, "https://other.invalid")).status).toBe(403);
  for (const change of [
    { answers: { age: 50 } },
    { confirmSyntheticTest: false },
    { url: "https://invalid.example" },
    { requestId: "x" },
  ])
    expect((await call({ ...request(), ...change })).status).toBe(400);
  expect((await call("x".repeat(1025))).status).toBe(413);
  expect((await call({ ...request(), provider: "other" })).status).toBe(503);
  expect((await call()).status).toBe(429);
  expect(send).not.toHaveBeenCalled();
});

it("creates once and retrieves each option through the fixed ZA sandbox, exposing only the test projection", async () => {
  const one = sample(),
    two = { ...one, quote_package_id: randomUUID(), suggested_premium: 18900 };
  send
    .mockResolvedValueOnce(Response.json([one, two]))
    .mockResolvedValueOnce(Response.json(one))
    .mockResolvedValueOnce(Response.json(two));
  const input = request();
  const [first, second] = await Promise.all([call(input), call(input)]);
  expect(second.status).toBe(409);
  expect(first.headers.get("cache-control")).toContain("no-store");
  expect(first.status).toBe(200);
  const output = await first.json();
  expect(output).toMatchObject({
    status: "test_only",
    environment: "sandbox",
    requestId: input.requestId,
    options: [
      { premiumCents: 18749, annualPremiumCents: 224988 },
      { premiumCents: 18900, annualPremiumCents: 226800 },
    ],
  });
  for (const secret of [
    "restricted",
    "hidden",
    "never echo",
    one.quote_package_id,
    one.product_module_definition_id,
    apiKey,
    operator,
    "excess",
    "base_premium",
  ])
    expect(JSON.stringify(output)).not.toContain(secret);
  expect(send.mock.calls.map(([u]) => u)).toEqual([
    url + "?version=draft",
    url + "/" + one.quote_package_id,
    url + "/" + two.quote_package_id,
  ]);
  const init = send.mock.calls[0][1]!;
  expect(init).toMatchObject({
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: { authorization: "Basic " + Buffer.from(apiKey + ":").toString("base64") },
  });
  expect(JSON.parse(String(init.body))).toEqual({
    type: moduleId,
    cover_amount: 10000000,
    age: 40,
    smoker: false,
    cardio_fitness_level: "couch_potato",
    early_warning_network_benefit: true,
    extraction_benefit: true,
  });
  expect(send.mock.calls[1][1]).toMatchObject({ method: "GET", body: undefined });
});

const run = () => exerciseProvider("root", "workbench-demo-v1");
it("does not dispatch cancelled requests or accept cover different from the test risk", async () => {
  await expect(exerciseProvider("root", "workbench-demo-v1", AbortSignal.abort())).rejects.toThrow(
    "timeout",
  );
  expect(send).not.toHaveBeenCalled();
  send.mockResolvedValueOnce(Response.json([{ ...sample(), sum_assured: 1 }]));
  await expect(run()).rejects.toThrow("mismatch");
  expect(send).toHaveBeenCalledTimes(1);
});
it.each([
  { currency: "USD" },
  { suggested_premium: undefined },
  { suggested_premium: 1.1 },
  { suggested_premium: 0 },
  { sum_assured: -1 },
  { billing_frequency: "annual" },
  { created_at: "bad" },
  { quote_package_id: "../other" },
  { module: { type: "wrong" } },
  { created_at: "2027-01-01T00:00:00Z" },
])("rejects invalid package %o", async (change) => {
  send.mockResolvedValueOnce(Response.json([{ ...sample(), ...change }]));
  await expect(run()).rejects.toThrow(/invalid_response|mismatch/);
  expect(send).toHaveBeenCalledTimes(1);
});
it.each([
  "quote_package_id",
  "product_module_definition_id",
  "suggested_premium",
  "sum_assured",
  "created_at",
] as const)("rejects changed %s on retrieval", async (field) => {
  const q = sample();
  const next =
    field === "created_at"
      ? new Date().toISOString()
      : typeof q[field] === "string"
        ? randomUUID()
        : 123;
  send
    .mockResolvedValueOnce(Response.json([q]))
    .mockResolvedValueOnce(Response.json({ ...q, [field]: next }));
  await expect(run()).rejects.toThrow("mismatch");
});
it("fails closed on unconfigured adapters, stale quotes, duplicate references and empty results", async () => {
  await expect(exerciseProvider("root", "unapproved")).rejects.toThrow("unavailable");
  vi.stubEnv("ROOT_SANDBOX_API_KEY", "");
  await expect(run()).rejects.toThrow("unavailable");
  expect(send).not.toHaveBeenCalled();
  vi.stubEnv("ROOT_SANDBOX_API_KEY", apiKey);
  const q = sample();
  send
    .mockResolvedValueOnce(Response.json([{ ...q, created_at: "2026-12-22T10:00:00Z" }]))
    .mockResolvedValueOnce(Response.json([q, q]))
    .mockResolvedValueOnce(Response.json([]));
  await expect(run()).rejects.toThrow("expired");
  await expect(run()).rejects.toThrow("invalid_response");
  await expect(run()).rejects.toThrow("no_options");
});
it("never replays a failed create or echoes private service errors", async () => {
  send.mockRejectedValueOnce(Error(apiKey));
  const input = request();
  const res = await call(input);
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ error: "upstream" });
  expect((await call(input)).status).toBe(409);
  expect(send).toHaveBeenCalledTimes(1);
});
it("rejects partner errors, non JSON and oversized bodies", async () => {
  send
    .mockResolvedValueOnce(Response.json({ reason: "private" }, { status: 403 }))
    .mockResolvedValueOnce(new Response("<html>"))
    .mockResolvedValueOnce(Response.json(["x".repeat(131072)]));
  await expect(run()).rejects.toThrow("upstream");
  await expect(run()).rejects.toThrow("invalid_response");
  await expect(run()).rejects.toThrow("invalid_response");
});
it("supports an independent adapter and preserves annual cents without returning its reference", async () => {
  const option = {
    ...rootOption(sample(), moduleId),
    frequency: "annual" as const,
    premiumCents: 100001,
  };
  const result = await runSandbox(
    { id: "test", scenario: "annual", create: async () => [option], retrieve: async () => option },
    new AbortController().signal,
  );
  expect(result.options[0]).toMatchObject({
    monthlyEquivalentCents: 8333,
    annualPremiumCents: 100001,
  });
  expect(result.options[0]).not.toHaveProperty("reference");
});
