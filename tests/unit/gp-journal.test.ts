import { afterAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { UIMessage } from "ai";
import { readUIMessageStream, type UIMessageChunk } from "ai";
import { searchMedicalYear } from "@/lib/engine/medical";
import { openRunJournal, readTurn, type TurnRecord } from "@/lib/runs";
import { proposeDecision, confirmDecision, quoteSchema } from "@/lib/decisions";
import { readAnswerEvidence } from "@/lib/answer-evidence";
import { viewPolicy } from "@/lib/view-flags";
import { closeStore } from "@/lib/db";
import { verifiedAnnualRequest } from "@/lib/annual-proof";
import { createGenerateHandler } from "@/app/api/generate-ui/route";
import { gpPairCohort } from "@/lib/gp-comparison";
import { annualProvenance } from "@/lib/annual-revisions";
import type { CheckPart } from "@/lib/verify/grounding";
import {
  annualCare,
  gpRequestSchema,
  type GpRequest,
  type AnnualRerunInputs,
} from "@/lib/annual-handoff";

const dir = await mkdtemp(join(tmpdir(), "gp-replay-"));
vi.stubEnv("DATA_DIR", dir);
vi.stubEnv("ADAPTIVE_GP_VIEW", "1");
vi.stubEnv("ADAPTIVE_GP_PERCENT", "100");
vi.stubEnv("PAUSED_CATEGORIES", "");
afterAll(async () => {
  closeStore();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
const chatId = "gp-test";
const inputs: AnnualRerunInputs = {
  adults: 2,
  children: 0,
  chronicMonthlyZar: 1234.56,
  maxMonthlyBudgetZar: 3456.78,
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 0,
  admissionsPerYear: 0,
  limit: 4,
};
const output = { inputs, ...searchMedicalYear(inputs) };
const part = {
  type: "tool-planMedicalYear" as const,
  toolCallId: "test",
  state: "output-available" as const,
  input: inputs,
  output,
};
type SourceMessage = { parts: CheckPart[] };
// The exact observations captured before redaction. No fixture writes a claim:
// the real POST route must prove and claim every origin and descendant.
const sources = new Map<string, SourceMessage>();
const pending: Promise<void>[] = [];
const post = createGenerateHandler(
  () => {
    throw Error("Unexpected model call");
  },
  (task) => pending.push(task()),
);
// One browser cookie jar, as a real client has: the first live request claims
// the chat and every later request carries the same opaque owner cookie.
let ownerCookie = "";
function rememberOwnerCookie(response: Response) {
  const match = response.headers.get("set-cookie")?.match(/(?:^|,\s*)qd_owner=([^;]+)/);
  if (match && !ownerCookie) ownerCookie = `qd_owner=${match[1]}`;
}

async function record(turnId: string, abort = false) {
  const journal = await openRunJournal(chatId, { builderOnly: true, startRetention: false });
  await journal.push({ type: "start", messageId: turnId });
  await journal.push({
    type: "tool-input-available",
    toolName: "planMedicalYear",
    toolCallId: "test",
  });
  await journal.push({ type: "tool-output-available", toolCallId: "test", output });
  await journal.push({ type: abort ? "abort" : "finish" });
  await journal.end();
  sources.set(turnId, { parts: [part] });
  return (await readTurn(turnId))!;
}
function eligibleIds(source: TurnRecord) {
  const offers = source.rows
    .filter((row) => row.category === "medical")
    .map((row) => ({ ...row, category: "medical" as const }));
  const pair = offers
    .flatMap((a) => offers.map((b) => [a, b] as const))
    .find(([a, b]) => gpPairCohort(a, b) === "known_base_reversal");
  if (!pair) throw Error("Fixture needs an evaluated GP reversal");
  return [pair[0].productId, pair[1].productId] as [string, string];
}
async function streamMessage(response: Response) {
  if (response.status !== 200) throw Error(await response.text());
  const frames = (await response.text())
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)) as UIMessageChunk);
  let message: UIMessage | undefined;
  for await (const item of readUIMessageStream({
    stream: new ReadableStream({
      start(controller) {
        for (const frame of frames) controller.enqueue(frame);
        controller.close();
      },
    }),
  }))
    message = item;
  // The scheduled journal write, not only the browser stream, is the receipt.
  await Promise.all(pending);
  if (!message) throw Error("A response message is required");
  sources.set(message.id, { parts: message.parts as CheckPart[] });
  return message;
}
async function rerun(
  source: string,
  ids: string[],
  edit: Partial<GpRequest["care"]> = {},
  chat = chatId,
  replayId?: string,
) {
  const original = await readTurn(source);
  const sourceMessage = sources.get(source);
  if (!original || !sourceMessage) throw Error("Missing authenticated source fixture");
  const provenance = annualProvenance(source);
  const care = {
    ...annualCare(inputs, 7),
    ...edit,
  };
  const candidate = {
    source,
    ids,
    visits: 7,
    revision: provenance ? provenance.revision + 1 : 0,
    requestId: replayId ?? crypto.randomUUID(),
    care,
  };
  const parsed = gpRequestSchema.safeParse(candidate);
  if (!parsed.success) throw Error("Invalid request fixture");
  const checked = verifiedAnnualRequest(chat, parsed.data, original, sourceMessage.parts);
  const response = await post(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(ownerCookie ? { cookie: ownerCookie } : {}),
      },
      body: JSON.stringify({
        id: chat,
        messages: [
          { role: "assistant", id: source, parts: sourceMessage.parts },
          { role: "user", id: candidate.requestId, metadata: { gpRequest: candidate } },
        ],
      }),
    }),
  );
  rememberOwnerCookie(response);
  return { response, candidate: parsed.data, checked };
}

describe("recorded GP adjustments", () => {
  it("replays a real annual turn and its descendant through route, journal and decisions", async () => {
    const source = await record("original");
    expect(source.ok).toBe(true);
    const ids = eligibleIds(source);
    const first = await rerun(source.turnId, ids);
    if (!first.checked) throw Error("The fixture did not preserve the original source observation");
    const message = await streamMessage(first.response);
    const policy = viewPolicy(message.parts);
    expect(policy).toMatchObject({
      builderOnly: true,
      adaptiveGp: true,
      rerun: { ids, visits: 7, revision: 0, source: "original" },
    });
    const browser = readAnswerEvidence({ parts: message.parts, modelSpec: null });
    expect(browser.singleCall?.inputs).toEqual({ ...inputs, gpVisitsPerYear: 7 });
    const recorded = (await readTurn(message.id))!;
    expect(recorded.ok).toBe(true);
    expect(recorded.annual).toMatchObject({
      chatId,
      source: source.turnId,
      revision: 0,
      pair: ids,
    });
    expect(browser.verified).toBe(true);
    expect(browser.offers.length).toBeGreaterThan(1);
    for (const offer of browser.offers)
      expect(recorded.rows).toContainEqual(expect.objectContaining(quoteSchema.parse(offer)));
    const quote = quoteSchema.parse(browser.offers[0]);
    const request = { chatId, turnId: recorded.turnId, quote };
    expect(
      await proposeDecision({ ...request, quote: { ...quote, monthlyZar: quote.monthlyZar + 1 } }),
    ).toMatchObject({ status: "blocked", code: "price_mismatch" });
    const proposal = await proposeDecision(request);
    if (proposal.status !== "proposed") throw Error(proposal.code);
    expect(await confirmDecision({ decisionId: proposal.decisionId, consent: true })).toMatchObject(
      { status: "bound", callbackRequested: false },
    );

    expect(
      (await rerun(source.turnId, ids, {}, chatId, first.candidate.requestId)).response.status,
    ).toBe(409);
    expect(first.candidate.revision).toBe(0);
    const descendant = await rerun(recorded.turnId, ids);
    expect(descendant.checked).not.toBeNull();
    const descendantMessage = await streamMessage(descendant.response);
    expect(viewPolicy(descendantMessage.parts).rerun).toMatchObject({
      source: recorded.turnId,
      requestId: descendant.candidate.requestId,
      revision: 1,
    });
    expect((await readTurn(descendantMessage.id))?.annual).toMatchObject({
      chatId,
      source: recorded.turnId,
      revision: 1,
      pair: ids,
    });

    const { readEvents } = await import("@/lib/event-store");
    const verified = (await readEvents()).filter(
      (event) => event.name === "gp_rerun" && event.reason === "verified",
    );
    expect(verified).toHaveLength(2);
    expect(verified[0]).toMatchObject({ chatId, turnId: "original", visits: 7 });
    const raw = JSON.stringify(verified);
    expect(raw).not.toContain("chronicMonthlyZar");
    expect(raw).not.toContain("1234.56");
  });
  it("rejects forged assumptions, omitted fields, foreign sources and reused identities", async () => {
    const source = await record("original2");
    const ids = eligibleIds(source);
    const original = sources.get(source.turnId)!;
    const altered = original.parts.map((entry) =>
      entry.type === "tool-planMedicalYear"
        ? {
            ...entry,
            output: { ...(entry.output as object), inputs: { ...inputs, adults: 3 } },
          }
        : entry,
    );
    const valid: GpRequest = {
      source: source.turnId,
      ids,
      visits: 7,
      revision: 0,
      requestId: crypto.randomUUID(),
      care: annualCare(inputs, 7),
    };
    expect(verifiedAnnualRequest(chatId, valid, source, altered)).toBeNull();
    expect((await rerun(source.turnId, ids, {}, "different")).response.status).toBe(409);
    expect((await rerun(source.turnId, ids, { chronicMonthlyZar: 1234.55 })).response.status).toBe(
      409,
    );
    expect(
      (await rerun(source.turnId, ids, { chronicMonthlyZar: undefined })).response.status,
    ).toBe(409);
    // A pair that is not a known base reversal cannot be rerun even with the
    // adaptive pilot enabled: it is refused as unavailable, not merely
    // unverified, by the same short-circuit that gates a disabled pilot.
    const unknownPair = await rerun(source.turnId, [ids[0], "unknown"]);
    expect(unknownPair.response.status).toBe(409);
    expect(await unknownPair.response.json()).toMatchObject({
      error: "This adjustment is unavailable. Start a fresh comparison.",
    });
    const aborted = await record("aborted", true);
    expect(aborted.ok).toBe(false);
    expect((await rerun(aborted.turnId, ids)).response.status).toBe(409);
    vi.stubEnv("ADAPTIVE_GP_PERCENT", "0");
    expect((await rerun(source.turnId, ids)).response.status).toBe(409);
    vi.stubEnv("ADAPTIVE_GP_PERCENT", "100");
    vi.stubEnv("ADAPTIVE_GP_VIEW", "0");
    expect((await rerun(source.turnId, ids)).response.status).toBe(409);
    const { readEvents } = await import("@/lib/event-store");
    const rejected = (await readEvents()).filter((event) => event.name === "gp_rerun");
    // Pair-eligibility failures (unknown pair) short-circuit before the proof
    // check, so they land in rejected-unavailable; forged/foreign proofs and
    // the aborted source remain rejected-unverified.
    expect(
      rejected.filter(
        (event) => event.reason === "rejected-unverified" && event.turnId === source.turnId,
      ),
    ).toHaveLength(3);
    expect(
      rejected.filter(
        (event) => event.reason === "rejected-unverified" && event.turnId === "aborted",
      ),
    ).toHaveLength(1);
    expect(rejected.filter((event) => event.reason === "rejected-unavailable")).toHaveLength(3);
  });
});
