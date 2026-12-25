import { afterAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { UIMessageChunk } from "ai";
import { searchMedicalYear } from "@/lib/engine/medical";
import { medicalYearSearchSchema } from "@/lib/inputs";
import { streamFile, openRunJournal } from "@/lib/runs";
import { closeStore } from "@/lib/db";

const dir = await mkdtemp(join(tmpdir(), "queue-journal-parity-"));
vi.stubEnv("DATA_DIR", dir);
afterAll(async () => {
  closeStore();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

const assumptions = medicalYearSearchSchema.parse({
  adults: 2,
  children: 1,
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 1,
  chronicMonthlyZar: 379,
  admissionsPerYear: 0,
  maxMonthlyBudgetZar: 8131,
  limit: 6,
});

async function replayObservation(missingFields?: Record<string, unknown>) {
  const raw = await readFile(streamFile("parity"), "utf8");
  const chunks = raw
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)) as UIMessageChunk);
  const input = chunks.find((chunk) => chunk.type === "tool-input-available");
  const result = chunks.find(
    (chunk): chunk is Extract<UIMessageChunk, { type: "tool-output-available" }> =>
      chunk.type === "tool-output-available" && chunk.toolCallId === input?.toolCallId,
  );
  if (!result || typeof result.output !== "object" || result.output === null) return null;
  const output = result.output as { options?: unknown };
  const options = output.options;
  if (
    !Array.isArray(options) ||
    !options.every(
      (row) =>
        typeof row === "object" &&
        row !== null &&
        "planId" in row &&
        typeof row.planId === "string" &&
        "monthlyPremiumZar" in row &&
        typeof row.monthlyPremiumZar === "number" &&
        "annualTotalZar" in row &&
        typeof row.annualTotalZar === "number" &&
        "finePrintCatch" in row &&
        typeof row.finePrintCatch === "string",
    )
  )
    return null;
  const omitted = typeof input?.input === "object" && input.input !== null ? input.input : {};
  const reconstructed = medicalYearSearchSchema.parse({
    ...assumptions,
    ...omitted,
    ...missingFields,
  });
  return { recorded: options, recomputed: searchMedicalYear(reconstructed).options };
}

const fields = (
  options: readonly Pick<
    ReturnType<typeof searchMedicalYear>["options"][number],
    "planId" | "monthlyPremiumZar" | "annualTotalZar" | "finePrintCatch"
  >[],
) =>
  options.map((option) => ({
    productId: option.planId,
    monthlyZar: option.monthlyPremiumZar,
    annualTotalZar: option.annualTotalZar,
    finePrintCatch: option.finePrintCatch,
  }));

describe("actual-journal replay parity", () => {
  it("recomputes visible results from a redacted journal and fails changed omitted assumptions", async () => {
    const journal = await openRunJournal("parity", { builderOnly: true, startRetention: false });
    await journal.push({ type: "start", messageId: "assistant-parity" });
    await journal.push({
      type: "tool-input-available",
      toolCallId: "year",
      toolName: "planMedicalYear",
      input: assumptions,
    });
    await journal.push({
      type: "tool-output-available",
      toolCallId: "year",
      output: { inputs: assumptions, ...searchMedicalYear(assumptions) },
    });
    await journal.push({ type: "finish" });
    await journal.end();
    const raw = await readFile(streamFile("parity"), "utf8");
    expect(raw).not.toContain("8131");
    expect(raw).not.toContain('"chronicMonthlyZar":379');
    const observed = await replayObservation();
    expect(observed).not.toBeNull();
    expect(fields(observed!.recorded)).toEqual(fields(observed!.recomputed));
    expect(fields(observed!.recomputed)).toEqual(fields(searchMedicalYear(assumptions).options));
    expect(observed!.recomputed.length).toBeGreaterThan(1);
    const omittedChanged = {
      gpVisitsPerYear: 12,
      specialistVisitsPerYear: 3,
      chronicMonthlyZar: 2819,
      admissionsPerYear: 2,
    };
    expect(fields((await replayObservation(omittedChanged))!.recomputed)).not.toEqual(
      fields(observed!.recomputed),
    );
  });
});
