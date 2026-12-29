import { expect, it, vi } from "vitest";
import fixture from "../fixtures/insurance/nedbank-quote.json";
import { reconcileNedbank } from "@/lib/insurers/nedbank";

const bindings = [
  { assetId: "auto", kind: "car", itemReference: "1" },
  { assetId: "home", kind: "building", itemReference: "2" },
] as const;
const decode = (raw: unknown) => reconcileNedbank(raw, bindings);

it("does not silently normalise partner references", () => {
  const raw = structuredClone(fixture.response);
  raw.quoteItems[0].items[0].itemreference = " 1";
  expect(decode(raw).status).toBe("unavailable");
});

it("reconciles a single documented two-item total without publishing an offer", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  try {
    const receipt = decode(fixture.response);
    expect(receipt).toMatchObject({
      status: "reconciled",
      displayEligible: false,
      evidence: "documentation_fixture",
      price: {
        totalCents: 64076,
        policyFeeCents: 0,
        discountCents: 0,
        items: [
          { assetId: "auto", kind: "car", premiumCents: 29342, sasriaCents: 202 },
          { assetId: "home", kind: "building", premiumCents: 34169, sasriaCents: 363 },
        ],
      },
      billing: null,
      expiresAt: null,
      monthlyCents: null,
      annualCents: null,
    });
    expect(JSON.stringify(receipt)).not.toContain(fixture.response.quoteReferenceNumber);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("maps reordered items by verified reference and handles multiple cars", () => {
  const q = structuredClone(fixture.response);
  q.quoteItems.reverse();
  expect(decode(q)).toMatchObject({ price: { items: [{ assetId: "home" }, { assetId: "auto" }] } });
  q.quoteItems[1].items.unshift(q.quoteItems.shift()!.items[0]);
  expect(
    reconcileNedbank(q, [bindings[0], { assetId: "van", kind: "car", itemReference: "2" }]),
  ).toMatchObject({ price: { items: [{ assetId: "van" }, { assetId: "auto" }] } });
});
it("never assumes a building is home contents or that an extra item is a standalone offer", () => {
  expect(
    reconcileNedbank(fixture.response, [
      ...bindings,
      { assetId: "things", kind: "contents", itemReference: "3" },
    ]),
  ).toEqual({ status: "unavailable", reason: "unsupported_asset" });
  expect(reconcileNedbank(fixture.response, [bindings[0]])).toMatchObject({
    reason: "item_mismatch",
  });
  for (const duplicate of [
    { ...bindings[1], assetId: "auto" },
    { ...bindings[1], itemReference: "1" },
  ])
    expect(reconcileNedbank(fixture.response, [bindings[0], duplicate])).toMatchObject({
      reason: "invalid_request",
    });
});
it.each([640.75, 640.77, 646.41, 64076])("rejects unexplained price %s", (value) => {
  expect(decode({ ...fixture.response, totalPremium: { value, currency: "ZAR" } })).toEqual({
    status: "unavailable",
    reason: "total_mismatch",
  });
});
it.each([undefined, null, "293.42", 293.421, -1, Infinity, NaN, Number.MAX_VALUE])(
  "rejects invalid decimal rand %s",
  (value) => {
    const q = structuredClone(fixture.response);
    Object.assign(q.quoteItems[0].items[0].premium, { value });
    expect(decode(q)).toEqual({ status: "unavailable", reason: "invalid_response" });
  },
);
it("does not guess nonzero fees or discount treatment", () => {
  const q = structuredClone(fixture.response);
  q.policyFee.value = 10;
  q.totalPremium.value = 650.76;
  expect(decode(q)).toMatchObject({ reason: "unconfirmed_fee" });
  expect(decode({ ...fixture.response, discount: 1 })).toMatchObject({
    reason: "invalid_response",
  });
});
it("rejects failed, ambiguous or incomplete results without returning any partial premium", () => {
  const changes: ((q: typeof fixture.response) => void)[] = [
    (q) => (q.status = "DECLINED"),
    (q) => (q.product = "another carrier"),
    (q) => (q.quoteReferenceNumber = ""),
    (q) => (q.quoteItems[0].type = "HomeContents"),
    (q) => (q.quoteItems[0].type = "Building"),
    (q) => (q.quoteItems[0].items[0].status = "REFERRED"),
    (q) => (q.quoteItems[0].items[0].itemreference = "2"),
    (q) => (q.quoteItems[0].items[0].sasria.currency = "USD"),
    (q) => Reflect.deleteProperty(q.quoteItems[0].items[0], "sasria"),
    (q) => q.quoteItems.pop(),
    (q) => q.quoteItems.push(q.quoteItems[0]),
    (q) => (q.policyFee.currency = "EUR"),
  ];
  for (const change of changes) {
    const q = structuredClone(fixture.response);
    change(q);
    const result = decode(q);
    expect(result).toMatchObject({ status: "unavailable" });
    expect(result).not.toHaveProperty("price");
  }
});
