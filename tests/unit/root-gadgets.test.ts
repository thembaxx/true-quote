import { randomUUID } from "node:crypto";
import { beforeEach, afterEach, it, vi, expect } from "vitest";
import spec from "../fixtures/insurance/root-gadgets.json";
import { exerciseProvider } from "@/lib/insurers/registry";
import { POST } from "@/app/api/insurance/quotes/route";

const scenario = "gadget-v1";
const endpoint = "https://sandbox.rootplatform.com/v1/insurance/quotes";
const token = randomUUID();
const send = vi.fn<typeof fetch>();
const one = spec.created[0],
  two = spec.created[1],
  receipt = spec.retrieved;
const issue = Date.parse(receipt.created_at);
const run = () => exerciseProvider("root", scenario);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(issue);
  vi.stubGlobal("fetch", send);
  vi.stubEnv("INSURANCE_SANDBOX_ENABLED", "1");
  vi.stubEnv("INSURANCE_SANDBOX_TOKEN", token);
  vi.stubEnv("ROOT_GADGET_SANDBOX_ENABLED", "1");
  vi.stubEnv("ROOT_SANDBOX_API_KEY", randomUUID());
  vi.stubEnv("ROOT_SANDBOX_MODULE", undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  send.mockReset();
});
function operator(extra: Record<string, unknown> = {}) {
  return POST(
    new Request("http://localhost/api/insurance/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({
        requestId: randomUUID(),
        provider: "root",
        scenario,
        confirmSyntheticTest: true,
        ...extra,
      }),
    }),
  );
}

it("isolates the gadget switch and fixed request from the Workbench demo, Guardrisk and user input", async () => {
  vi.stubEnv("ROOT_GADGET_SANDBOX_ENABLED", "0");
  await expect(run()).rejects.toThrow("unavailable");
  vi.stubEnv("ROOT_GADGET_SANDBOX_ENABLED", "1");
  await expect(exerciseProvider("guardrisk", scenario)).rejects.toThrow("unavailable");
  await expect(exerciseProvider("root", "workbench-demo-v1")).rejects.toThrow("unavailable");
  for (const extra of [
    { model_name: spec.request.model_name },
    { imei: "private" },
    { type: "other" },
  ])
    expect((await operator(extra)).status).toBe(400);
  expect(send).not.toHaveBeenCalled();
});

it("reconciles the documented create and retrieve pair and returns only safe test fields", async () => {
  send.mockResolvedValueOnce(Response.json([one])).mockResolvedValueOnce(
    Response.json({
      ...receipt,
      restricted_data: spec.packageExample.restricted_data,
      input_data: { ...spec.request, private: "hidden" },
    }),
  );
  const response = await operator();
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(data).toMatchObject({
    status: "test_only",
    environment: "sandbox",
    provider: "root",
    scenario,
  });
  expect(data.options).toEqual([
    {
      option: 1,
      coverage: "theft_and_comprehensive",
      excessStatus: "unknown",
      premiumCents: 18749,
      coverCents: 1199900,
      currency: "ZAR",
      frequency: "monthly",
      monthlyEquivalentCents: 18749,
      annualPremiumCents: 224988,
      issuedAt: receipt.created_at,
      expiresAt: "2017-10-19T15:47:34.281Z",
    },
  ]);
  expect(JSON.stringify(data)).not.toMatch(
    /restricted|hidden|iPhone|guardrisk|base_premium|quote_package_id|commission/i,
  );
  expect(send.mock.calls.map(([url]) => url)).toEqual([
    endpoint + "?version=live",
    endpoint + "/" + one.quote_package_id,
  ]);
  expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toEqual(spec.request);
  expect(send.mock.calls[0][1]).toMatchObject({
    method: "POST",
    redirect: "error",
    cache: "no-store",
  });
  expect(send.mock.calls[1][1]).toMatchObject({ method: "GET", body: undefined });
});
it("withholds both options if the second reference cannot be confirmed", async () => {
  send
    .mockResolvedValueOnce(Response.json(spec.created))
    .mockResolvedValueOnce(Response.json(receipt))
    .mockResolvedValueOnce(Response.json({ private: "hidden" }, { status: 404 }));
  const res = await operator();
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ error: "upstream" });
  expect(send.mock.calls[2][0]).toBe(endpoint + "/" + two.quote_package_id);
});
it("accepts both package variants when each has complete matching data", async () => {
  // Construct a test-only second response. The published retrieve example covers only the first.
  send
    .mockResolvedValueOnce(Response.json(spec.created))
    .mockResolvedValueOnce(Response.json(receipt))
    .mockResolvedValueOnce(Response.json({ ...receipt, ...two }));
  const { options } = await run();
  expect(options.map((o) => [o.coverage, o.premiumCents, o.annualPremiumCents])).toEqual([
    ["theft_and_comprehensive", 18749, 224988],
    ["theft_only", 6250, 75000],
  ]);
});

it.each([
  { currency: "USD" },
  { billing_frequency: "yearly" },
  { product_module_definition_id: "bad" },
  { module: { ...one.module, make: "Other" } },
  { module: { ...one.module, model: "other" } },
  { module: { ...one.module, type: "guardrisk" } },
  { input_data: { model_name: "other" } },
  { base_premium: undefined },
  { package_name: "unexpected" },
  { quote_package_id: "../x" },
])("rejects conflicting or unrecognised create terms %o", async (change) => {
  send.mockResolvedValueOnce(Response.json([{ ...one, ...change }]));
  await expect(run()).rejects.toThrow(/invalid_response|mismatch/);
  expect(send).toHaveBeenCalledTimes(1);
});
it.each([
  { currency: undefined },
  { billing_frequency: undefined },
  { product_module_definition_id: undefined },
  { quote_package_id: two.quote_package_id },
  { package_name: two.package_name },
  { module: { ...one.module, model: "other" } },
  { sum_assured: 100 },
  { base_premium: 15000 },
  { suggested_premium: 14999 },
  { created_at: new Date(issue + 1000).toISOString() },
  { product_module_definition_id: randomUUID() },
])("refuses incomplete or changed retrieval %o", async (change) => {
  send
    .mockResolvedValueOnce(Response.json([receipt]))
    .mockResolvedValueOnce(Response.json({ ...receipt, ...change }));
  await expect(run()).rejects.toThrow(/invalid_response|mismatch/);
});
it("never treats historical fixtures as current", async () => {
  vi.setSystemTime(issue + 7 * 86400000);
  send.mockResolvedValueOnce(Response.json(spec.created));
  await expect(run()).rejects.toThrow("expired");
  expect(send).toHaveBeenCalledTimes(1);
});
it("does not consolidate duplicates into a new product", async () => {
  send.mockResolvedValueOnce(Response.json([one, { ...one, quote_package_id: randomUUID() }]));
  await expect(run()).rejects.toThrow("invalid_response");
});
