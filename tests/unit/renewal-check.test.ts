import { describe, expect, it } from "vitest";
import {
  buildRenewalWhatsAppUrl,
  renewalCheck,
  renewalHouseholdLabel,
  renewalShareText,
  RENEWAL_MAX_ADULTS,
} from "@/lib/renewal-check";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { formatZar } from "@/lib/engine/money";

/** A moment inside the 2027 published-table year the rows describe. */
const IN_2027 = new Date("2027-01-15T08:00:00Z");
/** The year after: every 2027 card has been superseded. */
const IN_2028 = new Date("2028-01-15T08:00:00Z");

const bonitas = MEDICAL_PLANS.find((plan) => plan.id === "bonitas-bonstart-plus")!;
const discovery = MEDICAL_PLANS.find((plan) => plan.id === "discovery-essential-smart")!;

describe("renewalCheck household figures", () => {
  it("prices the published 2027 table for the household and the change against what is paid now", () => {
    const outcome = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 4000, adults: 2, children: 1 },
      IN_2027,
    );
    expect(outcome.status).toBe("priced");
    if (outcome.status !== "priced") return;
    // principal 2189 + adult dependant 2082 + child 965 = 5236; the engine owns this sum.
    expect(outcome.nextMonthlyZar).toBe(5236);
    expect(outcome.nextAnnualZar).toBe(5236 * 12);
    expect(outcome.changeMonthlyZar).toBe(1236);
    expect(outcome.changeAnnualZar).toBe(1236 * 12);
    expect(outcome.changePct).toBe(30.9);
    expect(outcome.currentMonthlyZar).toBe(4000);
  });

  it("charges children at the child rate only and names the household in words", () => {
    const outcome = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 5236, adults: 2, children: 1 },
      IN_2027,
    );
    expect(outcome.status).toBe("priced");
    if (outcome.status !== "priced") return;
    expect(outcome.changeMonthlyZar).toBe(0);
    expect(outcome.changeAnnualZar).toBe(0);
    expect(renewalHouseholdLabel(outcome.adults, outcome.children)).toBe("2 adults and 1 child");
  });

  it("leads the alternatives with the catch and lists them cheapest first, excluding the plan you hold", () => {
    const outcome = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 5200, adults: 2, children: 1 },
      IN_2027,
    );
    expect(outcome.status).toBe("priced");
    if (outcome.status !== "priced") return;
    expect(outcome.alternatives.length).toBe(MEDICAL_PLANS.length - 1);
    expect(outcome.alternatives.some((alt) => alt.planId === bonitas.id)).toBe(false);
    const prices = outcome.alternatives.map((alt) => alt.monthlyZar);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    for (const alt of outcome.alternatives) {
      expect(alt.finePrintCatch.length).toBeGreaterThan(20);
      expect(alt.sourceUrl).toMatch(/^https:\/\//);
      expect(alt.monthlyChangeCents).toBe(Math.round((alt.monthlyZar - 5200) * 100));
    }
  });

  it("shows no stale contribution as a 2027 figure once its year has passed", () => {
    const outcome = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 4000, adults: 1, children: 0 },
      IN_2028,
    );
    expect(outcome.status).toBe("stale");
    if (outcome.status !== "stale") return;
    expect(outcome.message).toContain("paused");
    expect(renewalShareText(outcome)).toBe("");
  });

  it("refuses a household or premium that cannot be a real one", () => {
    const badAdults = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 4000, adults: 0, children: 0 },
      IN_2027,
    );
    expect(badAdults.status).toBe("invalid");
    const badChildren = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 4000, adults: 1, children: -1 },
      IN_2027,
    );
    expect(badChildren.status).toBe("invalid");
    const badPremium = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 0, adults: 1, children: 0 },
      IN_2027,
    );
    expect(badPremium.status).toBe("invalid");
    const typo = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 9_000_000, adults: 1, children: 0 },
      IN_2027,
    );
    expect(typo.status).toBe("invalid");
    const unknownPlan = renewalCheck(
      { planId: "not-a-plan", currentMonthlyZar: 4000, adults: 1, children: 0 },
      IN_2027,
    );
    expect(unknownPlan.status).toBe("invalid");
    expect(RENEWAL_MAX_ADULTS).toBeGreaterThan(1);
  });
});

describe("renewalCheck when the plan is not in the tables", () => {
  it("states what the tables cannot answer and still prices the same household", () => {
    const outcome = renewalCheck(
      { planId: null, currentMonthlyZar: 4500, adults: 1, children: 2 },
      IN_2027,
    );
    expect(outcome.status).toBe("not-in-tables");
    if (outcome.status !== "not-in-tables") return;
    expect(outcome.alternatives.length).toBe(MEDICAL_PLANS.length);
    expect(outcome.currentMonthlyZar).toBe(4500);
    expect(outcome.questions.length).toBeGreaterThan(0);
    expect(outcome.questions).toContain(
      "What will my 2027 premium be in writing, and what exactly changed from 2026?",
    );
  });

  it("states no switch cut-off date, because the tables hold none", () => {
    const outcome = renewalCheck(
      { planId: discovery.id, currentMonthlyZar: 3000, adults: 1, children: 0 },
      IN_2027,
    );
    const text = renewalShareText(outcome);
    expect(text).toContain("holds no sourced switch cut-off date");
    expect(text).toMatch(/confirm it with the scheme/i);
  });
});

describe("renewalShareText", () => {
  it("leads with the catch, then the 2027 figure, then the delta and the source", () => {
    const outcome = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 4000, adults: 2, children: 1 },
      IN_2027,
    );
    const text = renewalShareText(outcome);
    const lines = text.split("\n");
    expect(lines[0]).toBe("QuoteDesk renewal check: Bonitas BonStart Plus");
    expect(lines[1]).toBe(`The catch: ${bonitas.finePrintCatch}`);
    expect(lines[2]).toContain("2027 monthly for 2 adults and 1 child:");
    expect(lines[3]).toContain(`up ${formatZar(1236)} a month, up ${formatZar(14832)} a year`);
    expect(text).toContain(bonitas.rateCardVersion);
    expect(text).toContain(bonitas.sourceUrl);
    expect(text).toContain("not a quote");
    // No account, no phone number and no quote id in the pack.
    expect(text).not.toMatch(/phone|whatsapp|id:|quote #/i);
  });

  it("carries the catch for every alternative and no stale plan", () => {
    const outcome = renewalCheck(
      { planId: bonitas.id, currentMonthlyZar: 4000, adults: 2, children: 1 },
      IN_2027,
    );
    const text = renewalShareText(outcome);
    for (const alt of outcome.status === "priced" ? outcome.alternatives : []) {
      expect(text).toContain(`${alt.scheme} ${alt.plan}:`);
      expect(text).toContain(`The catch: ${alt.finePrintCatch}`);
    }
    expect(text).not.toContain("Bonitas BonStart Plus: ");
  });

  it("returns nothing for a check with no figures to share", () => {
    expect(renewalShareText({ status: "invalid", message: "Enter a premium." })).toBe("");
  });
});

describe("buildRenewalWhatsAppUrl", () => {
  it("encodes the pack and points the recipient at the renewal check", () => {
    const url = buildRenewalWhatsAppUrl(
      "QuoteDesk renewal check\nline two",
      "https://quotedesk.co.za",
    );
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const text = decodeURIComponent(url.slice("https://wa.me/?text=".length));
    expect(text).toContain("QuoteDesk renewal check\nline two");
    expect(text).toContain("Check yours: https://quotedesk.co.za/renewal");
  });

  it("does not double a trailing slash on the origin", () => {
    const url = buildRenewalWhatsAppUrl("x", "https://quotedesk.co.za/");
    expect(decodeURIComponent(url)).toContain("https://quotedesk.co.za/renewal");
  });
});
