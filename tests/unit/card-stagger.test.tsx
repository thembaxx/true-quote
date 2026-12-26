// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MotionConfig } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnnualCostCard } from "@/components/cards/AnnualCostCard";
import { MedicalAidCard } from "@/components/cards/MedicalAidCard";
import { MetricCard } from "@/components/cards/MetricCard";
import { ScenarioSimulatorCard } from "@/components/cards/ScenarioSimulatorCard";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { UnavailableCard } from "@/components/cards/UnavailableCard";
import { DecisionAnswer } from "@/components/DecisionAnswer";
import { HouseholdDecision } from "@/components/HouseholdDecision";
import { StreamingScope } from "@/components/streaming-context";
import { householdTotal } from "@/lib/engine/household";
import { STAGGER_FAST } from "@/lib/motion";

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

describe("Comparison card staggered entrance during streaming", () => {
  it("deals offer cards in on the 55ms editorial stagger even while streaming is active", () => {
    const { container } = render(
      <StreamingScope streaming>
        <SectionGrid title="Hospital plans" columns={3}>
          <MedicalAidCard
            productId="plan-1"
            category="medical"
            provider="Discovery Health"
            name="KeyCare Plus"
            monthlyZar={1950}
            finePrintCatch="Network hospital only."
            rank={1}
          />
          <MedicalAidCard
            productId="plan-2"
            category="medical"
            provider="Bonitas"
            name="BonEssential"
            monthlyZar={2150}
            finePrintCatch="Designated service providers."
            rank={2}
          />
          <MedicalAidCard
            productId="plan-3"
            category="medical"
            provider="Momentum"
            name="Evolve"
            monthlyZar={2300}
            finePrintCatch="Two-day hospital co-payment."
            rank={3}
          />
        </SectionGrid>
      </StreamingScope>,
    );

    const cards = [...container.querySelectorAll("article[data-entrance-delay]")];
    expect(cards).toHaveLength(3);
    expect(cards.map((card) => Number(card.getAttribute("data-entrance-delay")))).toEqual([
      0,
      STAGGER_FAST,
      2 * STAGGER_FAST,
    ]);
  });

  it("re-indexes stagger delays cleanly when filtering by provider and caps the deck at three steps", async () => {
    const items = Array.from({ length: 9 }, (_, index) => ({
      id: `opt-${index + 1}`,
      provider: index < 3 ? "Discovery Health" : "Bonitas",
      monthlyZar: 2000 + index * 100,
    }));

    const { container } = render(
      <StreamingScope streaming>
        <SectionGrid title="Annual comparison" columns={3}>
          {items.map((item, index) => (
            <AnnualCostCard
              key={item.id}
              productId={item.id}
              category="medical"
              provider={item.provider}
              name={`Plan ${index + 1}`}
              monthlyPremiumZar={item.monthlyZar}
              annualPremiumZar={item.monthlyZar * 12}
              annualShortfallZar={1800}
              annualTotalZar={item.monthlyZar * 12 + 1800}
              finePrintCatch="Network rules apply."
              rank={index + 1}
            />
          ))}
        </SectionGrid>
      </StreamingScope>,
    );

    const initialDelays = [...container.querySelectorAll("article[data-entrance-delay]")].map(
      (card) => Number(card.getAttribute("data-entrance-delay")),
    );
    // The deck caps at three steps (165ms): later cards arrive together
    // rather than waiting invisible-but-tappable through a longer stagger.
    expect(initialDelays).toEqual([
      0,
      STAGGER_FAST,
      2 * STAGGER_FAST,
      3 * STAGGER_FAST,
      3 * STAGGER_FAST,
      3 * STAGGER_FAST,
      3 * STAGGER_FAST,
      3 * STAGGER_FAST,
      3 * STAGGER_FAST,
    ]);

    const filterGroup = screen.getByRole("group", { name: "Filter by provider" });
    fireEvent.click(within(filterGroup).getByRole("button", { name: /Bonitas/ }));
    // The grid now wraps cards in AnimatePresence, so filtered-out cards
    // leave on the next frame even with no exit running at this width.
    await waitFor(() => {
      const filteredDelays = [...container.querySelectorAll("article[data-entrance-delay]")].map(
        (card) => Number(card.getAttribute("data-entrance-delay")),
      );
      expect(filteredDelays).toEqual([
        0,
        STAGGER_FAST,
        2 * STAGGER_FAST,
        3 * STAGGER_FAST,
        3 * STAGGER_FAST,
        3 * STAGGER_FAST,
      ]);
    });
  });

  it("staggers MetricCard, ScenarioSimulatorCard, and UnavailableCard inside SectionGrid during streaming", () => {
    const { container } = render(
      <StreamingScope streaming>
        <SectionGrid title="Summary metrics" columns={3}>
          <MetricCard label="Monthly total" value="R3 200" amountZar={3200} cadence="month" />
          <ScenarioSimulatorCard
            plan="Bonitas BonSave"
            scenario="Appendectomy"
            typicalCostZar={45000}
            medicalAidPaysZar={42000}
            outOfPocketZar={3000}
            caveat="Non-DSP admission carries an excess."
          />
          <UnavailableCard
            title="Gap cover unavailable"
            reason="No rate table loaded for gap cover yet."
            canStill="Compare base hospital plans."
          />
        </SectionGrid>
      </StreamingScope>,
    );

    const delays = [...container.querySelectorAll("article[data-entrance-delay]")].map((card) =>
      Number(card.getAttribute("data-entrance-delay")),
    );
    expect(delays).toEqual([0, STAGGER_FAST, 2 * STAGGER_FAST]);
  });

  it("wires reply comparison surfaces to the shared tactile entrance delay", () => {
    const offers = [0, 1].map((n) => ({
      productId: `ent-${n}`,
      provider: `Provider ${n}`,
      name: `Plan ${n}`,
      category: "insurance" as const,
      monthlyZar: 1000 + n * 100,
      finePrintCatch: `Condition ${n}`,
    }));
    const inputs = { children: 0, adults: 1, monthlyBudgetZar: 4000 };
    const output = householdTotal(inputs);

    const { container } = render(
      <StreamingScope streaming>
        <DecisionAnswer offers={offers} first={offers[0]} turnId="ent-turn" gp={false} />
        <HouseholdDecision output={{ inputs, ...output }} turnId="ent-household" />
      </StreamingScope>,
    );

    const sections = [...container.querySelectorAll("section[data-entrance-delay]")];
    expect(sections).toHaveLength(2);
    expect(sections.map((section) => Number(section.getAttribute("data-entrance-delay")))).toEqual([
      0, 0,
    ]);
  });

  it("collapses all entrance delays to 0 when reduced motion is preferred", () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <StreamingScope streaming>
          <SectionGrid title="Hospital plans" columns={2}>
            <MedicalAidCard
              productId="plan-1"
              category="medical"
              provider="Discovery Health"
              name="KeyCare Plus"
              monthlyZar={1950}
              finePrintCatch="Network hospital only."
              rank={1}
            />
            <MedicalAidCard
              productId="plan-2"
              category="medical"
              provider="Bonitas"
              name="BonEssential"
              monthlyZar={2150}
              finePrintCatch="Designated service providers."
              rank={2}
            />
          </SectionGrid>
        </StreamingScope>
      </MotionConfig>,
    );

    const delays = [...container.querySelectorAll("article[data-entrance-delay]")].map((card) =>
      Number(card.getAttribute("data-entrance-delay")),
    );
    expect(delays).toEqual([0, 0]);
  });

  it("moves roving focus across provider filter pills on arrow keys", () => {
    render(
      <SectionGrid title="Hospital plans" columns={2}>
        <MedicalAidCard
          productId="plan-1"
          category="medical"
          provider="Discovery Health"
          name="KeyCare Plus"
          monthlyZar={1950}
          finePrintCatch="Network hospital only."
          rank={1}
        />
        <MedicalAidCard
          productId="plan-2"
          category="medical"
          provider="Bonitas"
          name="BonEssential"
          monthlyZar={2150}
          finePrintCatch="Designated service providers."
          rank={2}
        />
        {Array.from({ length: 7 }, (_, i) => (
          <MedicalAidCard
            key={i}
            productId={"extra-" + i}
            category="medical"
            provider="Bonitas"
            name={"Extra " + i}
            monthlyZar={2150}
            finePrintCatch="Designated service providers."
            rank={3 + i}
          />
        ))}
      </SectionGrid>,
    );

    const filterGroup = screen.getByRole("group", { name: "Filter by provider" });
    const allButton = within(filterGroup).getByRole("button", { name: /All/ });
    const discoveryButton = within(filterGroup).getByRole("button", { name: /Discovery Health/ });
    allButton.focus();
    fireEvent.keyDown(allButton, { key: "ArrowRight" });
    expect(document.activeElement).toBe(discoveryButton);
    expect(discoveryButton.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(discoveryButton, { key: "Home" });
    expect(document.activeElement).toBe(allButton);
    expect(allButton.getAttribute("tabindex")).toBe("0");
  });
});
