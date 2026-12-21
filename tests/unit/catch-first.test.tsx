// @vitest-environment jsdom
// The catch-first stream rule, mechanically checked at every priced surface:
// on every offer card variant and in the short-answer panel, the catch block
// must precede the hero figure in DOM order, so a reader who sees only the
// top of a card (or bails early on a slow connection) meets the fine print
// before the flattering number. Run with `pnpm check`.
import type { ComponentType } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnnualCostCard } from "@/components/cards/AnnualCostCard";
import { CreditCardLimitCard } from "@/components/cards/CreditCardLimitCard";
import { CreditCardPayoffCard } from "@/components/cards/CreditCardPayoffCard";
import { HomeLoanCard } from "@/components/cards/HomeLoanCard";
import { InsuranceCard } from "@/components/cards/InsuranceCard";
import { MedicalAidCard } from "@/components/cards/MedicalAidCard";
import { PersonalLoanCard } from "@/components/cards/PersonalLoanCard";
import type { OfferCardProps } from "@/components/cards/OfferCardShell";
import { InlineResult } from "@/components/InlineResult";
import type { InlineSummary } from "@/lib/inline-result";

function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
});

/** True when `first` comes before `second` in document order. */
function precedes(first: Element, second: Element) {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
}

const CATCH = "Two-day hospital co-payment applies to every admission.";

const CARDS: [string, ComponentType<OfferCardProps>][] = [
  ["MedicalAidCard", MedicalAidCard],
  ["InsuranceCard", InsuranceCard],
  ["PersonalLoanCard", PersonalLoanCard],
  ["HomeLoanCard", HomeLoanCard],
  ["CreditCardLimitCard", CreditCardLimitCard],
  ["CreditCardPayoffCard", CreditCardPayoffCard],
];

describe("catch-first stream order", () => {
  for (const [name, Card] of CARDS) {
    it(`${name} leads with the catch, before the hero figure`, () => {
      const { container } = render(
        <Card
          productId="plan-1"
          category="medical"
          provider="Discovery Health"
          name="KeyCare Plus"
          monthlyZar={1950}
          finePrintCatch={CATCH}
          rank={1}
          excessZar={2500}
          annualRatePct={11.5}
          monthlyFeeZar={69}
          initiationFeeZar={1200}
          totalCostZar={42000}
          monthsToSettle={36}
          minLimitZar={5000}
          maxLimitZar={80000}
          gpCopayZar={250}
        />,
      );
      const catchBlock = container.querySelector("[data-catch-block], [data-card-catch]");
      const figure = container.querySelector(".figure");
      expect(catchBlock).not.toBeNull();
      expect(figure).not.toBeNull();
      expect(precedes(catchBlock as Element, figure as Element)).toBe(true);
    });
  }

  it("AnnualCostCard leads with the catch, before the annual figure", () => {
    const { container } = render(
      <AnnualCostCard
        productId="plan-1"
        category="medical"
        provider="Discovery Health"
        name="KeyCare Plus"
        monthlyPremiumZar={2730}
        annualPremiumZar={32760}
        annualShortfallZar={10700}
        annualTotalZar={43460}
        finePrintCatch={CATCH}
        rank={1}
      />,
    );
    const catchBlock = container.querySelector("[data-catch-block], [data-card-catch]");
    const figure = container.querySelector(".figure");
    expect(catchBlock).not.toBeNull();
    expect(figure).not.toBeNull();
    expect(precedes(catchBlock as Element, figure as Element)).toBe(true);
  });

  it("the short-answer panel keeps the catch before the hero figure", () => {
    const summary: InlineSummary = {
      offers: [
        {
          productId: "med-1",
          category: "medical",
          provider: "Medihelp",
          name: "MedMove",
          monthlyZar: 2730,
          annualTotalZar: 43460,
          annualPremiumZar: 32760,
          annualShortfallZar: 10700,
          finePrintCatch: CATCH,
          rank: 1,
        },
      ],
      best: {
        productId: "med-1",
        category: "medical",
        provider: "Medihelp",
        name: "MedMove",
        monthlyZar: 2730,
        annualTotalZar: 43460,
        annualPremiumZar: 32760,
        annualShortfallZar: 10700,
        finePrintCatch: CATCH,
        rank: 1,
      },
      metrics: [],
      scenario: null,
      basis: "rank",
      count: 1,
    };
    const { container } = render(<InlineResult summary={summary} />);
    const catchBlock = container.querySelector("[data-catch-block], [data-card-catch]");
    const figure = container.querySelector("[data-inline-figure]");
    expect(catchBlock).not.toBeNull();
    expect(figure).not.toBeNull();
    expect(precedes(catchBlock as Element, figure as Element)).toBe(true);
  });

  it("a missing catch still renders its fallback before the figure", () => {
    const { container } = render(
      <MedicalAidCard
        productId="plan-1"
        category="medical"
        provider="Discovery Health"
        name="KeyCare Plus"
        monthlyZar={1950}
        finePrintCatch=""
        rank={1}
      />,
    );
    const catchBlock = container.querySelector("[data-catch-block], [data-card-catch]");
    const figure = container.querySelector(".figure");
    expect(catchBlock).not.toBeNull();
    expect(precedes(catchBlock as Element, figure as Element)).toBe(true);
    // The fallback is stated, not silent: the reader meets it as the catch.
    expect(catchBlock?.textContent).toContain("Conditions are not listed here");
  });
});
