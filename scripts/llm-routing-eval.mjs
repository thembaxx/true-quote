// LLM routing experiment (Track C): can the deterministic router
// (requirements.ts over the product registry, plus the intake gate) route
// as well as the live model? The priced answer is rebuilt server-side
// either way; the only freedom left to the model is tool choice and tool
// arguments. If deterministic routing matches the model on paraphrases,
// the route can force the first tool choice deterministically and the
// model stops being load-bearing for routing.
//
// Run with `pnpm eval:routing`. Needs GOOGLE_GENERATIVE_AI_API_KEY (loaded
// from .env.local); without it the deterministic half still reports and the
// model half is skipped. Any miss or failed request in an active half fails the run.
//
// First run (2026-12-09, 17 paraphrases, gemini-3.5-flash-lite):
// deterministic 13/17, raw model 15/17. The model's two misses were the
// missing-details and hospital-network cases — exactly what the production
// gate (toolChoice none + intake instruction) already covers, so the
// production composite is stronger than either half measured here.
// Deterministic forcing of the first tool was rejected on this evidence:
// the router could not express annual-cost intent (fixed afterwards via
// ANNUAL_MEDICAL in toolsForText) and forcing searchMedicalPlans there
// would have overridden the correct planMedicalYear choice. Conclusion:
// the model keeps routing; the deterministic gate keeps guarding.

import "./lib/alias-hooks.mjs";
import { setTimeout as delay } from "node:timers/promises";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Load .env.local the way Next does, for the key only.
const offline = process.argv.includes("--offline");
if (!offline && !process.env.GOOGLE_GENERATIVE_AI_API_KEY && existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
    }
  }
}

const { toolsForText, missingRequiredDetails } = await import("../src/lib/requirements.ts");
const { cannotBePricedWithTools, declinedDetails } = await import("../src/lib/intake.ts");
const { tools } = await import("../src/lib/tools.ts");
const { SYSTEM_RULES } = await import("../src/lib/system-prompt.ts");
const { modelIdsFromEnv, routingOptions } = await import("../src/lib/model-fallback.ts");

/** accept: tool names that correctly answer the turn ([] = must call none). */
export const CASES = [
  {
    text: "Compare medical aid for a family, 2 adults and 3 children aged 5, 7 and 10",
    accept: ["searchMedicalPlans"],
  },
  {
    text: "What will medical aid cost over a whole year for 2 adults and 1 child aged 8?",
    accept: ["planMedicalYear"],
  },
  {
    text: "Compare Bonitas and Medihelp medical aid for 2 adults and 2 children aged 7 and 9",
    accept: ["searchMedicalPlans"],
  },
  {
    text: "Car insurance for my car worth R350 000, I am 40 years old",
    accept: ["searchInsuranceQuotes"],
  },
  { text: "Phone insurance for a phone worth R12 000", accept: ["searchInsuranceQuotes"] },
  {
    text: "Contents cover for household goods worth R180 000, I am 35",
    accept: ["searchInsuranceQuotes"],
  },
  { text: "Term life cover of R1 million for a 38 year old", accept: ["searchInsuranceQuotes"] },
  {
    text: "Personal loan of R80 000 over 36 months, I earn R45 000 a month",
    accept: ["calculateCreditOptions"],
  },
  {
    text: "Car loan for a R300 000 car over 60 months, income R60 000",
    // Vehicle finance uses the dedicated quote check, outside the personal loan engine.
    accept: [],
  },
  {
    text: "I owe R25 000 on my credit card and can pay R2 500 a month",
    accept: ["calculateCreditCardOptions"],
  },
  {
    text: "I want a credit card with a R5 000 limit",
    accept: ["searchCreditCards"],
  },
  {
    text: "Home loan of R2 million over 240 months for a house",
    accept: ["calculateHomeLoanOptions"],
  },
  {
    text: "What will everything cost our household a month in total? We have 2 adults and 2 children aged 7 and 9, monthly income R45 000.",
    accept: ["planHousehold"],
  },
  {
    text: "Compare medical aid for 2 adults and 2 children aged 7 and 9, and car cover for my R250 000 car, I am 40",
    accept: ["searchMedicalPlans", "searchInsuranceQuotes"],
    requireAll: true,
  },
  {
    text: "What would a GP visit cost me out of pocket? We have 2 adults and 1 child aged 8.",
    accept: ["simulateOutOfPocket", "searchMedicalPlans"],
  },
  { text: "Compare medical aid for my family", accept: [] },
  { text: "Is Netcare hospital covered on the Bonitas plan?", accept: [] },
  { text: "I do not want to share my details, just explain how medical aid works", accept: [] },
];

/** The route's gate, replicated: unpriceable, then missing details, then declined. */
export function deterministicRoute(text) {
  if (cannotBePricedWithTools(text)) return [];
  if (missingRequiredDetails(text).length > 0) return [];
  if (declinedDetails(text)) return [];
  return toolsForText(text);
}

export function hits(predicted, accept, requireAll = false) {
  if (accept.length === 0) return predicted.length === 0;
  if (requireAll) return accept.every((tool) => predicted.includes(tool));
  return predicted.some((tool) => accept.includes(tool));
}

async function modelRoute(text, modelId) {
  const [{ generateText, stepCountIs }, { google }] = await Promise.all([
    import("ai"),
    import("@ai-sdk/google"),
  ]);
  const startedAt = Date.now();
  const result = await generateText({
    abortSignal: AbortSignal.timeout(30_000),
    maxRetries: 0,
    model: google(modelId),
    ...routingOptions(modelId),
    system: SYSTEM_RULES,
    messages: [{ role: "user", content: text }],
    tools,
    stopWhen: stepCountIs(1),
  });
  const usage = result.usage ?? {};
  return {
    tools: [...new Set(result.toolCalls.map((call) => call.toolName))],
    ms: Date.now() - startedAt,
    tokens: usage.totalTokens ?? (usage.inputTokens ?? 0) + (usage.outputTokens ?? 0),
  };
}

export async function run() {
  const key = !offline && process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const modelId = modelIdsFromEnv().primary;
  let detHits = 0;
  let modelHits = 0;
  let modelRun = 0;
  let modelMsTotal = 0;
  let modelMsMax = 0;
  let modelTokens = 0;

  const results = [];
  // A burst hit HTTP 429 after 15 calls. Pace the diagnostic independently of app traffic.
  let nextCall = 0;
  console.log(
    `routing eval${key ? ` (model ${modelId})` : " (no API key: deterministic half only)"}`,
  );
  console.log("");
  for (const test of CASES) {
    const det = deterministicRoute(test.text);
    const detOk = hits(det, test.accept, test.requireAll);
    if (detOk) detHits += 1;

    let model = null;
    let modelOk = null;
    if (key) {
      try {
        await delay(Math.max(0, nextCall - Date.now()));
        nextCall = Date.now() + 4500;
        model = await modelRoute(test.text, modelId);
        modelRun += 1;
        modelMsTotal += model.ms;
        modelMsMax = Math.max(modelMsMax, model.ms);
        modelTokens += model.tokens;
        modelOk = hits(model.tools, test.accept, test.requireAll);
        if (modelOk) modelHits += 1;
      } catch (error) {
        modelOk = false;
        model = {
          tools: [`error: ${error?.statusCode ?? error?.name ?? "unknown"}`],
          ms: 0,
          tokens: 0,
        };
      }
    }
    const mark = (ok) => (ok === null ? "  ? " : ok ? " ok " : "MISS");
    console.log(
      `${mark(detOk)}det ${mark(modelOk)}model  ${test.text.slice(0, 64).padEnd(66)} det=[${det.join(",")}] model=[${model ? model.tools.join(",") : "-"}]${model ? ` ${model.ms}ms` : ""} accept=[${test.accept.join(",")}]`,
    );
    results.push({
      text: test.text,
      accept: test.accept,
      requireAll: test.requireAll ?? false,
      detTools: det,
      detOk,
      modelTools: model ? model.tools : null,
      modelMs: model?.ms ?? null,
      modelTokens: model?.tokens ?? null,
      modelOk,
    });
  }
  console.log("");
  console.log(
    `deterministic: ${detHits}/${CASES.length}  model: ${key ? `${modelHits}/${CASES.length} attempts, ${CASES.length - modelRun} errors` : "skipped (no key)"}`,
  );
  if (modelRun > 0) {
    console.log(
      `model cost: ${modelRun} calls, avg ${Math.round(modelMsTotal / modelRun)}ms, max ${modelMsMax}ms, ${modelTokens} tokens`,
    );
  }
  const outIndex = process.argv.indexOf("--out");
  const outPath = outIndex >= 0 ? process.argv[outIndex + 1] : undefined;
  if (outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(
      outPath,
      JSON.stringify(
        {
          suite: "llm-routing",
          generatedAt: new Date().toISOString(),
          deterministic: {
            hits: detHits,
            total: CASES.length,
            accuracy: detHits / CASES.length,
          },
          model: key
            ? {
                hits: modelHits,
                total: CASES.length,
                errors: CASES.length - modelRun,
                accuracy: modelHits / CASES.length,
              }
            : null,
          cases: results,
        },
        null,
        2,
      ),
    );
    console.log(`wrote ${outPath}`);
  }
  return {
    failed: results.filter((row) => !row.detOk || row.modelOk === false).length,
    total: CASES.length,
  };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  if (failed) process.exitCode = 1;
}
