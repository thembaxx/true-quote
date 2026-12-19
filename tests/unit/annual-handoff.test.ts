// The full-year handoff: confirmed inputs carry over, an explicit zero stays a
// zero, a missing input takes the engine default and is shown, the rebuilt
// request validates against the tool schema, and both named plans must be in
// the returned offers before they are compared. Pure logic, no model.
import { describe, expect, it } from "vitest";
import { parseIntent } from "@/lib/intent";
import {
  annualEligibility,
  bothOfferIdsPresent,
  composeAnnualRerun,
  confirmedAnnualInputs,
} from "@/lib/annual-handoff";
import { presentation } from "@/lib/presentation";
import { composeIntent, DEFAULT_PROFILE } from "@/lib/profile";
import type { InlineOffer } from "@/lib/inline-result";

const call = {
  tool: "planMedicalYear",
  inputs: {
    children: 2,
    childAges: [8, 8],
    adults: 2,
    gpVisitsPerYear: 9,
    specialistVisitsPerYear: 2,
    admissionsPerYear: 0,
    chronicMonthlyZar: 1234,
  },
};

const offer = (productId: string): InlineOffer => ({
  productId,
  category: "medical",
  provider: "Scheme",
  name: "Plan",
  monthlyZar: 1000,
  finePrintCatch: "Catch.",
});

describe("confirmedAnnualInputs", () => {
  it("reads the confirmed inputs from a planMedicalYear call", () => {
    const confirmed = confirmedAnnualInputs(call);
    expect(confirmed).toMatchObject({
      children: 2,
      childAges: [8, 8],
      adults: 2,
      gpVisitsPerYear: 9,
      chronicMonthlyZar: 1234,
    });
  });

  it("fills a missing mix from the engine default but keeps an explicit zero", () => {
    const zero = confirmedAnnualInputs({
      tool: "planMedicalYear",
      inputs: { children: 2, gpVisitsPerYear: 0 },
    });
    expect(zero?.gpVisitsPerYear).toBe(0);
    expect(zero?.specialistVisitsPerYear).toBe(2);
    expect(zero?.admissionsPerYear).toBe(0);
    const missing = confirmedAnnualInputs({ tool: "planMedicalYear", inputs: { children: 2 } });
    expect(missing?.gpVisitsPerYear).toBe(4);
  });

  it("refuses another tool or an input the schema rejects", () => {
    expect(
      confirmedAnnualInputs({ tool: "searchMedicalPlans", inputs: { children: 2 } }),
    ).toBeNull();
    expect(confirmedAnnualInputs(undefined)).toBeNull();
    expect(confirmedAnnualInputs({ tool: "planMedicalYear", inputs: { children: 99 } })).toBeNull();
  });
});

describe("composeAnnualRerun", () => {
  it("rebuilds a complete request with the new count and preserved inputs", () => {
    const confirmed = confirmedAnnualInputs(call)!;
    const text = composeAnnualRerun(confirmed, 12);
    expect(text).not.toBeNull();
    expect(text).toContain("- gpVisitsPerYear: 12");
    expect(text).toContain("- chronicMonthlyZar: R1");
    expect(text).toContain("- children: 2");
  });

  it("routes back to planMedicalYear with every typed input intact", () => {
    const confirmed = confirmedAnnualInputs(call)!;
    const text = composeAnnualRerun(confirmed, 12)!;
    const routed = parseIntent([text]);
    expect(routed?.tool).toBe("planMedicalYear");
    expect(routed?.args).toMatchObject({
      children: 2,
      childAges: [8, 8],
      adults: 2,
      gpVisitsPerYear: 12,
      specialistVisitsPerYear: 2,
      admissionsPerYear: 0,
      chronicMonthlyZar: 1234,
    });
  });

  it("refuses an invalid count", () => {
    const confirmed = confirmedAnnualInputs(call)!;
    expect(composeAnnualRerun(confirmed, 25)).toBeNull();
    expect(composeAnnualRerun(confirmed, -1)).toBeNull();
    expect(composeAnnualRerun(confirmed, 1.5)).toBeNull();
  });

  // CodeRabbit (major): the handoff must not silently drop or replace a
  // confirmed input on the way to a tool call. Replay a full accepted annual
  // call, change only the GP count, and require every other label intact.
  it("changes only the GP count and preserves every other confirmed input", () => {
    const full = {
      tool: "planMedicalYear",
      inputs: {
        children: 0,
        adults: 2,
        ageYears: 50,
        creditableCoverYears: 10,
        maxMonthlyBudgetZar: 6000,
        gpVisitsPerYear: 4,
        specialistVisitsPerYear: 0,
        admissionsPerYear: 0,
        chronicMonthlyZar: 750,
      },
    };
    const confirmed = confirmedAnnualInputs(full)!;
    const text = composeAnnualRerun(confirmed, 6)!;
    const routed = parseIntent([text]);
    expect(routed?.tool).toBe("planMedicalYear");
    expect(routed?.args).toMatchObject({
      children: 0,
      adults: 2,
      ageYears: 50,
      creditableCoverYears: 10,
      maxMonthlyBudgetZar: 6000,
      gpVisitsPerYear: 6,
      specialistVisitsPerYear: 0,
      admissionsPerYear: 0,
      chronicMonthlyZar: 750,
    });
  });

  it("survives the profile context composeIntent appends", () => {
    const confirmed = confirmedAnnualInputs(call)!;
    const text = composeAnnualRerun(confirmed, 12)!;
    const routed = parseIntent([composeIntent(text, DEFAULT_PROFILE)]);
    expect(routed?.tool).toBe("planMedicalYear");
    expect(routed?.args).toMatchObject({
      children: 2,
      gpVisitsPerYear: 12,
      chronicMonthlyZar: 1234,
    });
  });
});

describe("the handoff is a real request, not a local follow-up", () => {
  it("is not intercepted by the presentation focus path", () => {
    // submitIntent only keeps a question local when presentation() resolves a
    // focus; the annual rerun must fall through to an actual tool call.
    expect(
      presentation("What would my whole year of medical aid cost?", "turn-1", undefined),
    ).toBeNull();
  });
});

describe("both plans present before comparing", () => {
  const offers = [offer("plan-a"), offer("plan-b")];

  it("requires both named IDs in the returned offers", () => {
    expect(bothOfferIdsPresent(offers, ["plan-a", "plan-b"])).toBe(true);
    expect(bothOfferIdsPresent(offers, ["plan-a", "plan-c"])).toBe(false);
    expect(bothOfferIdsPresent(offers, ["plan-a"])).toBe(false);
  });

  it("distinguishes a plan outside the results from an unavailable one", () => {
    const knownA = "bonitas-bonstart-plus";
    const knownB = "medihelp-medmove";
    // Both known and present → comparable.
    expect(annualEligibility([offer(knownA), offer(knownB)], [knownA, knownB])).toBe("comparable");
    // A known plan this limited result omitted is outside the results.
    expect(annualEligibility([offer(knownA)], [knownA, knownB])).toBe("outside-results");
    // A plan no table knows is unavailable.
    expect(annualEligibility([offer(knownA), offer(knownB)], [knownA, "not-a-plan"])).toBe(
      "unavailable",
    );
  });
});
