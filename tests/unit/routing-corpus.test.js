// Offline routing corpus: golden South African ask phrasings scored against
// the deterministic gate (tools, missing fields, conceptual/unpriceable/
// declined classification) with per-class accuracy gates. The live-model
// routing eval stays nightly (it costs calls); this pins the pure router
// on every commit, in the languages and phrasings members actually use.
// Run with `pnpm test`.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { declinedDetails, householdBeyondPricingRange } from "@/lib/intake";
import {
  canPriceDespiteDecline,
  isCardPayoffAsk,
  isConceptualOnly,
  missingRequiredDetails,
  toolsForText,
} from "@/lib/requirements";
import { cannotBePricedWithTools } from "@/lib/intake";
import { parseIntent } from "@/lib/intent";
import { tools } from "@/lib/tools";
import { buildSpecFromToolParts } from "@/lib/deterministic-spec";
import { verifySpec } from "@/lib/verify/grounding";

// Each entry: conversation user texts + expectations computed from the same
// pure functions the route gate uses. `tools` reads the latest text (or the
// joined conversation for a submitted-details turn, as the route does).
const CORPUS = [
  // --- medical: priced outright -------------------------------------------
  {
    cls: "medical-price",
    texts: [
      "Compare medical aid for 2 adults and 2 children. Ages are 40 and 38, kids are 7 and 9, all in Gauteng.",
    ],
    toolsAll: ["searchMedicalPlans"],
    missingNone: ["childAges", "children", "adults"],
    beyond: false,
  },
  {
    cls: "medical-price",
    texts: [
      "Medical aid for a family, we are 2 adults and 3 kids, ages 12, 9 and 4, I am 35, in Cape Town",
    ],
    toolsAll: ["searchMedicalPlans"],
    missingNone: ["childAges", "children"],
  },
  {
    cls: "medical-price",
    texts: [
      "I earn R35 000 a month, what medical aid can I afford for 2 adults and 1 child aged 5?",
    ],
    toolsAll: ["searchMedicalPlans"],
    missingNone: ["childAges"],
  },
  {
    cls: "medical-price",
    texts: ["Budget of R4 000 a month for medical aid, 2 adults, children 7 and 9"],
    toolsAll: ["searchMedicalPlans"],
    missingNone: ["childAges"],
  },
  // --- medical: asks for the missing step ----------------------------------
  {
    cls: "medical-ask-ages",
    texts: ["Compare medical aid for 2 adults and 2 children in Gauteng."],
    toolsAll: ["searchMedicalPlans"],
    missingAll: ["childAges"],
    missingNone: ["children", "adults"],
  },
  {
    cls: "medical-ask-ages",
    texts: ["Vergelyk mediese hulp vir 2 volwassenes en 2 kinders in Gauteng."],
    toolsAll: ["searchMedicalPlans"],
    missingAll: ["childAges"],
  },
  {
    cls: "medical-ask-ages",
    texts: ["Medical aid for my family: 2 adults, 2 children, Gauteng"],
    toolsAll: ["searchMedicalPlans"],
    missingAll: ["childAges"],
  },
  {
    cls: "medical-ask-counts",
    texts: ["I need medical aid quotes"],
    toolsAll: ["searchMedicalPlans"],
    missingAll: ["children", "adults"],
  },
  {
    cls: "medical-ask-counts",
    texts: ["Medical aid quote please. We are a family of four in Durban."],
    toolsAll: ["searchMedicalPlans"],
    missingAll: ["children", "adults"],
  },
  {
    cls: "medical-ask-counts",
    texts: ["Qhathanisa usizo lwezokwelapha kumndeni wami"],
    toolsAll: ["searchMedicalPlans"],
    missingAll: ["children", "adults"],
  },
  {
    cls: "medical-af-zu",
    texts: ["Mediese skema kwotasies asseblief, 2 volwassenes en kinders van 7 en 9"],
    toolsAll: ["searchMedicalPlans"],
  },
  {
    cls: "medical-af-zu",
    texts: ["Qhathanisa umshwalense wezempilo womndeni wami, abantu ababili nabantwana ababili"],
    toolsAll: ["searchMedicalPlans"],
  },
  {
    cls: "medical-af-zu",
    texts: ["Siekefonds kwotasie asseblief, 2 volwassenes en 2 kinders van 7 en 9"],
    toolsAll: ["searchMedicalPlans"],
  },
  // --- insurance ------------------------------------------------------------
  {
    cls: "insurance-price",
    texts: ["Car insurance for my Toyota Corolla worth R350 000, I am 41"],
    toolsAll: ["searchInsuranceQuotes"],
    missingNone: ["sumInsured", "dateOfBirth"],
  },
  {
    cls: "insurance-price",
    texts: ["Life insurance for R1 million cover, age 35"],
    toolsAll: ["searchInsuranceQuotes"],
    missingNone: ["sumInsured"],
  },
  {
    cls: "insurance-ask",
    texts: ["Short-term insurance quote for my house contents worth R500 000"],
    toolsAll: ["searchInsuranceQuotes"],
    missingNone: ["insuranceProduct", "dateOfBirth", "sumInsured"],
  },
  // --- credit ---------------------------------------------------------------
  {
    cls: "credit-price",
    texts: ["Personal loan of R80 000 over 36 months"],
    toolsAll: ["calculateCreditOptions"],
    missingNone: ["loanAmount", "loanTerm"],
  },
  {
    cls: "credit-price",
    texts: ["Home loan R2 million over 20 years"],
    toolsAll: ["calculateHomeLoanOptions"],
    missingNone: ["loanAmount", "loanTerm"],
  },
  {
    cls: "credit-price",
    texts: ["Credit card debt payoff plan, I owe R40 000 and can pay R2 500 a month"],
    toolsAll: ["calculateCreditCardOptions"],
    payoff: true,
  },
  {
    cls: "credit-ask",
    texts: ["What credit limit can I get?"],
    toolsAll: ["searchCreditCards"],
    missingAll: ["cardLimit"],
    missingNone: ["loanAmount"],
  },
  // --- conceptual / unpriceable / beyond range ------------------------------
  {
    cls: "conceptual",
    texts: ["How does medical aid work?"],
    conceptual: true,
  },
  {
    cls: "conceptual",
    texts: ["What does comprehensive car insurance cover?"],
    conceptual: true,
  },
  {
    cls: "conceptual",
    texts: ["Explain excesses on building insurance"],
    conceptual: true,
  },
  {
    cls: "unpriceable",
    texts: ["Which hospital is covered on my plan?"],
    unpriceable: true,
  },
  {
    cls: "unpriceable",
    texts: ["Is Netcare in my network?"],
    unpriceable: true,
  },
  {
    cls: "beyond-range",
    texts: ["Price medical aid for 7 adults and 2 children"],
    beyond: true,
    unpriceable: true,
  },
  {
    cls: "beyond-range",
    texts: ["How much will a household of 8 adults and 12 children cost for medical aid?"],
    beyond: true,
    unpriceable: true,
  },
  // --- declines -------------------------------------------------------------
  {
    cls: "declined",
    texts: ["I do not want to share my income. Just answer generally."],
    declined: true,
    toolsNone: true,
  },
  {
    cls: "declined",
    texts: ["I cannot share those details. Answer generally and do not price anything."],
    declined: true,
    toolsNone: true,
  },
  {
    cls: "declined-priceable",
    texts: [
      "Compare medical aid for 2 adults and 2 children in Gauteng.",
      "I cannot share those details.",
    ],
    declined: true,
    priceableDespiteDecline: true,
  },
  // --- submitted intake details re-price from the earlier ask ---------------
  {
    cls: "submitted-details",
    texts: [
      "Compare medical aid for 2 adults and 2 children in Gauteng.",
      "Details from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2\n- province: Gauteng\nUse these values when calling the tools.",
    ],
    toolsAll: ["searchMedicalPlans"],
    missingNone: ["childAges", "children", "adults"],
  },
];

function evaluate(entry) {
  const latest = entry.texts[entry.texts.length - 1] ?? "";
  const joined = entry.texts.join("\n");
  const tools = toolsForText(latest).length > 0 ? toolsForText(latest) : toolsForText(joined);
  const missing = missingRequiredDetails(latest, entry.texts);
  const problems = [];
  for (const tool of entry.toolsAll ?? []) {
    if (!tools.includes(tool)) problems.push(`tools missing ${tool} (got ${tools.join(",")})`);
  }
  if (entry.toolsNone && tools.length > 0)
    problems.push(`tools should be none (got ${tools.join(",")})`);
  for (const field of entry.missingAll ?? []) {
    if (!missing.includes(field))
      problems.push(`missing should include ${field} (got ${missing.join(",")})`);
  }
  for (const field of entry.missingNone ?? []) {
    if (missing.includes(field))
      problems.push(`missing should exclude ${field} (got ${missing.join(",")})`);
  }
  if (entry.conceptual !== undefined && isConceptualOnly(latest) !== entry.conceptual) {
    problems.push(`conceptual should be ${entry.conceptual}`);
  }
  if (entry.unpriceable !== undefined && cannotBePricedWithTools(latest) !== entry.unpriceable) {
    problems.push(`unpriceable should be ${entry.unpriceable}`);
  }
  if (entry.beyond !== undefined && householdBeyondPricingRange(latest) !== entry.beyond) {
    problems.push(`beyond-range should be ${entry.beyond}`);
  }
  if (entry.declined !== undefined && declinedDetails(latest) !== entry.declined) {
    problems.push(`declined should be ${entry.declined}`);
  }
  if (
    entry.priceableDespiteDecline !== undefined &&
    canPriceDespiteDecline(entry.texts) !== entry.priceableDespiteDecline
  ) {
    problems.push(`priceableDespiteDecline should be ${entry.priceableDespiteDecline}`);
  }
  if (entry.payoff !== undefined && isCardPayoffAsk(latest) !== entry.payoff) {
    problems.push(`payoff should be ${entry.payoff}`);
  }
  return problems;
}

describe("routing corpus paraphrase mutations", () => {
  // Surface mutations that must never change a classification: member casing,
  // surrounding whitespace, and trailing politeness punctuation. A gate that
  // flips on casing alone would ask again for a detail already given.
  const mutations = [
    ["lowercased", (t) => t.toLowerCase()],
    ["uppercased", (t) => t.toUpperCase()],
    ["padded", (t) => `  ${t}  `],
    ["polite suffix", (t) => `${t.replace(/[.\s]+$/, "")} please.`],
    ["shouted first word", (t) => t.replace(/^\S+/, (w) => w.toUpperCase())],
  ];
  for (const [label, mutate] of mutations) {
    it(`every entry still routes as labelled when ${label}`, () => {
      const failures = [];
      for (const entry of CORPUS) {
        const mutated = { ...entry, texts: entry.texts.map(mutate) };
        const problems = evaluate(mutated);
        if (problems.length > 0) {
          failures.push(
            `[${entry.cls}] ${entry.texts[entry.texts.length - 1].slice(0, 50)}: ${problems.join("; ")}`,
          );
        }
      }
      assert.deepEqual(failures, [], failures.join("\n"));
    });
  }
});

describe("offline routing corpus", () => {
  it("every corpus entry routes as labelled", () => {
    const failures = [];
    for (const entry of CORPUS) {
      const problems = evaluate(entry);
      if (problems.length > 0) {
        failures.push(
          `[${entry.cls}] ${entry.texts[entry.texts.length - 1].slice(0, 70)}: ${problems.join("; ")}`,
        );
      }
    }
    assert.deepEqual(failures, [], failures.join("\n"));
  });

  it("per-class accuracy is 100% across a corpus of at least 24 entries", () => {
    assert.ok(CORPUS.length >= 24, `corpus thinned to ${CORPUS.length} entries`);
    const byClass = new Map();
    for (const entry of CORPUS) {
      const bucket = byClass.get(entry.cls) ?? { total: 0, passed: 0 };
      bucket.total += 1;
      if (evaluate(entry).length === 0) bucket.passed += 1;
      byClass.set(entry.cls, bucket);
    }
    const summary = [...byClass.entries()]
      .map(([cls, b]) => `${cls}: ${b.passed}/${b.total}`)
      .join("  ");
    console.log(`routing corpus accuracy — ${summary}`);
    for (const [cls, bucket] of byClass) {
      assert.equal(bucket.passed, bucket.total, `${cls} accuracy dropped`);
    }
  });
});

// Deterministic completeness (plan 037 Stream B bet): a priced-complete
// corpus entry is one that routes to exactly its labelled tool(s) with no
// required detail missing and no gate classification (conceptual,
// unpriceable, beyond-range, declined). It counts as deterministic-complete
// only when the intent parser produces the labelled tool, the real tool
// executes, and the built spec verifies against the rate rows: correct
// intent + validated args + verified figures, with no model anywhere.
describe("routing corpus deterministic completeness", () => {
  it("at least 95% of priced-complete entries complete without the model", async () => {
    const pricedComplete = CORPUS.filter((entry) => {
      const latest = entry.texts[entry.texts.length - 1] ?? "";
      return (
        (entry.toolsAll?.length ?? 0) >= 1 &&
        evaluate(entry).length === 0 &&
        missingRequiredDetails(latest, entry.texts).length === 0 &&
        !entry.conceptual &&
        !entry.unpriceable &&
        !entry.beyond &&
        !entry.declined
      );
    });

    const misses = [];
    let complete = 0;
    for (const entry of pricedComplete) {
      const label = `[${entry.cls}] ${entry.texts[entry.texts.length - 1].slice(0, 70)}`;
      const intent = parseIntent(entry.texts);
      if (!intent) {
        misses.push(`${label}: intent parser returned null`);
        continue;
      }
      const toolOk =
        entry.toolsAll.includes(intent.tool) ||
        (intent.tool === "planMedicalYear" && entry.toolsAll.includes("searchMedicalPlans"));
      if (!toolOk) {
        misses.push(`${label}: parsed ${intent.tool}, labelled ${entry.toolsAll.join(",")}`);
        continue;
      }
      const output = await tools[intent.tool].execute(intent.args, {
        toolCallId: "corpus-fast-path",
        messages: [],
      });
      const parts = [{ type: `tool-${intent.tool}`, output }];
      const spec = buildSpecFromToolParts(parts);
      if (!spec) {
        misses.push(`${label}: builder produced no spec`);
        continue;
      }
      if (!verifySpec(spec, parts).ok) {
        misses.push(`${label}: built spec failed grounding`);
        continue;
      }
      complete += 1;
    }

    const share = pricedComplete.length > 0 ? complete / pricedComplete.length : 0;
    assert.ok(
      pricedComplete.length >= 10,
      `priced-complete denominator too small: ${pricedComplete.length}`,
    );
    assert.ok(
      share >= 0.95,
      `deterministic-complete share ${(share * 100).toFixed(1)}% (${complete}/${pricedComplete.length}); misses:\n${misses.join("\n")}`,
    );
  });
});
