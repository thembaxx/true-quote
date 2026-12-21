import { DatabaseSync } from "node:sqlite";
import { it, expect, vi, afterEach } from "vitest";
import { POST, GET } from "@/app/api/realtime/route";
import { compareLive } from "@/lib/live-comparison";
import { searchCredit } from "@/lib/engine/credit";

let db: DatabaseSync;
vi.mock("@/lib/db", () => ({ store: () => db }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("requires consent and locks single-use sessions to the desk tool and monthly limit", async () => {
  db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE speech_usage(month TEXT PRIMARY KEY, used INTEGER NOT NULL)");
  vi.stubEnv("DATA_DIR", "test");
  vi.stubEnv("GEMINI_LIVE_API_KEY", "test-only");
  vi.stubEnv("GEMINI_LIVE_MONTHLY_LIMIT", "1");
  const upstream = vi.fn().mockResolvedValue(Response.json({ name: "auth_tokens/test" }));
  vi.stubGlobal("fetch", upstream);
  const request = (query = "") =>
    POST(
      new Request("https://desk.example/api/realtime" + query, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionConfig: { instructions: "untrusted override" } }),
      }),
    );
  expect((await request()).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
  const res = await request("?consent=1");
  expect(res.status).toBe(200);
  expect(await res.text()).not.toContain("test-only");
  const body = JSON.parse(upstream.mock.calls[0][1].body);
  expect(body.uses).toBe(1);
  expect(JSON.stringify(body.bidiGenerateContentSetup)).toContain("compare");
  expect(JSON.stringify(body)).not.toContain("untrusted override");
  expect((await request("?consent=1")).status).toBe(429);
  vi.stubEnv("GEMINI_LIVE_MONTHLY_LIMIT", "0");
  expect(await GET().json()).toEqual({ available: false });
  db.close();
});
const loan = { kind: "credit", principalZar: 50000, termMonths: 36 };
it("uses the loan engine, rejects model prices and honours the category pause", () => {
  const r = compareLive(loan);
  if ("error" in r) throw Error(r.error);
  expect(r.rows[0].monthlyZar).toBe(searchCredit(loan).options[0].monthlyTotalZar);
  expect(compareLive({ ...loan, monthlyZar: 1 })).toHaveProperty("error");
  expect(compareLive({ ...loan, termMonths: -1 })).toHaveProperty("error");
  vi.stubEnv("PAUSED_CATEGORIES", "credit");
  expect(compareLive(loan)).toHaveProperty("error");
});
it.each([
  { kind: "medical", adults: 1, children: 0, care: "gp_visit" },
  { kind: "insurance", product: "car", ageYears: 34, sumInsuredZar: 200000, claims: 2 },
  { kind: "home-loan", principalZar: 1000000, termMonths: 240 },
  { kind: "credit-card-limit", desiredLimitZar: 10000 },
  { kind: "credit-card-payoff", balanceZar: 10000, monthlyPaymentZar: 2000 },
])("returns verified costs and catches for $kind", (input) => {
  const r = compareLive(input);
  if ("error" in r) throw Error(r.error);
  expect(r.rows.length).toBeGreaterThan(0);
  expect(r.rows[0].finePrintCatch).toBeTruthy();
  expect(Object.keys(r.rows[0].details).length).toBeGreaterThan(0);
});
