// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { VoiceSession } from "@/components/Voice";
import { ComparisonMic } from "@/components/ComparisonMic";
import { careScenarios, claimScenarios, repaymentScenarios } from "@/lib/engine/offer-scenarios";
import { searchCredit } from "@/lib/engine/credit";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { searchInsurance } from "@/lib/engine/insurance";
import { toCents } from "@/lib/engine/money";
import type { InlineOffer } from "@/lib/inline-result";

function offer(
  productId: string,
  monthlyZar: number,
  category: InlineOffer["category"],
): InlineOffer {
  return { productId, monthlyZar, category, provider: "", name: "", finePrintCatch: "" };
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("holds each lender fixed, reconciles cents and refuses stale or unsupported loan scenarios", () => {
  for (const input of [
    { kind: "credit", principalZar: 50000, termMonths: 36 },
    { kind: "home-loan", principalZar: 800000, termMonths: 240 },
  ] as const) {
    const search = input.kind === "credit" ? searchCredit : searchHomeLoan;
    const original = search(input).options[0];
    const first = offer(original.offerId, original.monthlyTotalZar, "credit");
    const months = input.kind === "credit" ? 24 : 180;
    const [row, missing, stale] = repaymentScenarios(
      input,
      [first, { ...first, productId: "unknown" }, { ...first, monthlyZar: 1 }],
      months,
    );
    expect(row?.next.offerId).toBe(first.productId);
    expect(toCents(row!.totalChange) + toCents(original.totalRepayableZar)).toBe(
      toCents(row!.next.totalRepayableZar),
    );
    expect(row!.monthlyChange).toBeGreaterThan(0);
    expect(missing).toBeNull();
    expect(stale).toBeNull();
    expect(repaymentScenarios(input, [first], 999)[0]).toBeNull();
  }
});
it("adds only applicable stated excesses to annual premiums", () => {
  const input = { kind: "insurance", product: "phone", ageYears: 40, sumInsuredZar: 4000 } as const;
  const q = searchInsurance(input).quotes[0];
  const options = [offer(q.planId, q.monthlyPremiumZar, "insurance")];
  for (const count of [0, 1, 2, 3]) {
    const [result] = claimScenarios(input, options, count);
    expect(toCents(result!.year)).toBe(
      toCents(q.annualPremiumZar) + ((count * (count + 1)) / 2) * toCents(q.excessZar),
    );
  }
  expect(claimScenarios(input, options, 1.5)[0]).toBeNull();
});
it("shows both sides of the same benchmark bill and never substitutes a missing scheme", () => {
  const [row, missing] = careScenarios(
    [offer("bonitas-bonstart-plus", 0, "medical"), offer("unknown", 0, "medical")],
    "specialist",
  );
  expect(toCents(row!.outOfPocketZar) + toCents(row!.medicalAidPaysZar)).toBe(
    toCents(row!.typicalCostZar),
  );
  expect(missing).toBeNull();
});
it("accepts one explicit final choice and ignores revisions, ambiguity and cancelled callbacks", () => {
  const choose = vi.fn();
  const abort = vi.fn();
  const instances: Recognition[] = [];
  class Recognition {
    constructor() {
      instances.push(this);
    }
    start = vi.fn();
    abort = abort;
    onresult?: (e: unknown) => void;
  }
  vi.stubGlobal("SpeechRecognition", Recognition);
  const choices = [
    { label: "Service fee", value: "service", aliases: ["fees"] },
    { label: "Initiation fee", value: "init", aliases: ["fees"] },
  ];
  const view = render(
    <VoiceSession>
      <ComparisonMic choices={choices} choose={choose} />
    </VoiceSession>,
  );
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const event = (transcript: string, isFinal = true) => ({
    results: [Object.assign([{ transcript }], { isFinal })],
  });
  click("Compare by voice");
  expect(abort).not.toHaveBeenCalled();
  click("Start listening");
  act(() => instances[0].onresult?.(event("Service fee", false)));
  act(() => instances[0].onresult?.(event("fees")));
  expect(choose).not.toHaveBeenCalled();
  click("Start listening");
  const late = instances[1].onresult;
  click("Cancel listening");
  act(() => late?.(event("Service fee")));
  expect(choose).not.toHaveBeenCalled();
  click("Start listening");
  act(() => instances[2].onresult?.(event("Compare initiation fee.")));
  expect(choose).toHaveBeenCalledExactlyOnceWith("init");
  click("Start listening");
  view.unmount();
  expect(abort).toHaveBeenCalledTimes(4);
});
