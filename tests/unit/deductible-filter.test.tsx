// @vitest-environment jsdom
import "./fixed-excess-fixture";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareTableCard } from "@/components/cards/CompareTableCard";
import { InsuranceCard } from "@/components/cards/InsuranceCard";
import { MedicalAidCard } from "@/components/cards/MedicalAidCard";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { compareByDeductibleSort, deriveDeductibleMeta } from "@/lib/deductible";

function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query: string) => ({
    // Run these state tests with reduced motion: cards enter and leave
    // immediately, so filtering and sorting never race a spring or exit
    // animation under full-suite load.
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

const clientWidthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");

function stubClientWidth(width: number) {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return width;
    },
  });
}

function restoreClientWidth() {
  if (clientWidthDescriptor) {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", clientWidthDescriptor);
  } else {
    delete (HTMLElement.prototype as { clientWidth?: unknown }).clientWidth;
  }
}

function carDeck(large = false) {
  return render(
    <SectionGrid title="Car insurance" columns={2}>
      <InsuranceCard
        productId="outsurance-car"
        category="insurance"
        provider="OUTsurance"
        name="Car Comprehensive"
        monthlyZar={820}
        excessZar={2500}
        finePrintCatch="Excess of R2 500 per claim."
        rank={1}
      />
      <InsuranceCard
        productId="santam-car"
        category="insurance"
        provider="Santam"
        name="Car Exec"
        monthlyZar={910}
        excessZar={2000}
        finePrintCatch="Excess of R2 000 per claim."
        rank={2}
      />
      <InsuranceCard
        productId="king-price-car"
        category="insurance"
        provider="King Price"
        name="Car Value"
        monthlyZar={740}
        excessZar={3000}
        finePrintCatch="Excess of R3 000 per claim."
        rank={3}
      />
      <InsuranceCard
        productId="naked-car"
        category="insurance"
        provider="Naked"
        name="Car Essentials"
        monthlyZar={690}
        excessZar={3500}
        finePrintCatch="Excess of R3 500 per claim."
        rank={4}
      />
      {large &&
        Array.from({ length: 5 }, (_, index) => (
          <InsuranceCard
            key={index}
            productId={"fixture-" + index}
            category="insurance"
            provider="Naked"
            name="Car Essentials"
            monthlyZar={690}
            excessZar={3500}
            finePrintCatch="Excess of R3 500 per claim."
            rank={5 + index}
          />
        ))}
    </SectionGrid>,
  );
}

function cardOrder(container: HTMLElement): string[] {
  return [...container.querySelectorAll("article[data-deck-card]")].map((el) => {
    const text = el.textContent ?? "";
    if (text.includes("Car Exec")) return "Santam";
    if (text.includes("Car Value")) return "King Price";
    if (text.includes("Car Essentials")) return "Naked";
    return "OUTsurance";
  });
}

function chooseSort(label: string, optionLabel: string) {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(label, "i") }));
  fireEvent.click(screen.getByRole("option", { name: optionLabel }));
}

beforeEach(() => {
  stubMatchMedia();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  restoreClientWidth();
  window.localStorage.clear();
});

describe("deductible metadata helper", () => {
  it("returns null when fewer than two options vary", () => {
    expect(deriveDeductibleMeta([{ excessZar: 2000 }])).toBeNull();
    expect(deriveDeductibleMeta([{ excessZar: 0 }, { excessZar: 0 }])).toBeNull();
    expect(deriveDeductibleMeta([{}, {}])).toBeNull();
  });

  it("caps chip thresholds at four and keeps unpublished items last when sorting", () => {
    const meta = deriveDeductibleMeta([
      { excessZar: 500 },
      { excessZar: 1000 },
      { excessZar: 1500 },
      { excessZar: 2000 },
      { excessZar: 2500 },
      { excessZar: 3000 },
    ]);
    expect(meta?.kind).toBe("excess");
    expect(meta?.thresholds.length).toBeLessThanOrEqual(4);
    expect(meta?.thresholds[0].maxZar).toBe(500);

    const sorted = [
      { id: "missing" },
      { id: "high", excessZar: 3000 },
      { id: "low", excessZar: 1000 },
    ].sort((a, b) => compareByDeductibleSort(a, b, "deductible-asc", "excess"));
    expect(sorted.map((item) => item.id)).toEqual(["low", "high", "missing"]);
  });
});

describe("SectionGrid deductible filter and sort", () => {
  it("hides the deductible filter when every plan has the same excess", () => {
    render(
      <SectionGrid title="Term life" columns={2}>
        <InsuranceCard
          productId="life-1"
          category="insurance"
          provider="OUTsurance"
          name="Term Life"
          monthlyZar={300}
          excessZar={0}
          finePrintCatch="Ends at term."
          rank={1}
        />
        <InsuranceCard
          productId="life-2"
          category="insurance"
          provider="Santam"
          name="Term Life"
          monthlyZar={340}
          excessZar={0}
          finePrintCatch="Subject to underwriting."
          rank={2}
        />
      </SectionGrid>,
    );
    expect(screen.queryByRole("group", { name: "Filter by excess limit" })).toBeNull();
  });

  it("filters by excess limit, composes with provider filter, and resets cleanly", async () => {
    stubClientWidth(900);
    const { container } = carDeck(true);
    const filterGroup = screen.getByRole("group", { name: "Filter by excess limit" });
    expect(filterGroup).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Up to R2\s*500, 2 options$/ }));
    await waitFor(
      () => {
        expect(cardOrder(container)).toEqual(["OUTsurance", "Santam"]);
      },
      { timeout: 5000 },
    );

    // Combine with a provider whose excess exceeds R2 500 to verify recovery state.
    fireEvent.click(screen.getByRole("button", { name: /^Naked\s*6$/ }));
    await waitFor(
      () => {
        expect(
          screen.getByText(/No options match Naked with excess up to R2\s*500\./),
        ).toBeTruthy();
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
    await waitFor(
      () => {
        expect(cardOrder(container)).toEqual([
          "OUTsurance",
          "Santam",
          "King Price",
          ...Array(6).fill("Naked"),
        ]);
      },
      { timeout: 5000 },
    );
  });

  it("sorts comparison cards by excess and price while preserving DOM nodes", () => {
    stubClientWidth(900);
    const { container } = carDeck();
    const santamNode = [...container.querySelectorAll("article[data-deck-card]")].find((el) =>
      el.textContent?.includes("Car Exec"),
    );

    chooseSort("Sort options", "Lowest excess first");
    expect(cardOrder(container)).toEqual(["Santam", "OUTsurance", "King Price", "Naked"]);
    expect(
      [...container.querySelectorAll("article[data-deck-card]")].find((el) =>
        el.textContent?.includes("Car Exec"),
      ),
    ).toBe(santamNode);

    chooseSort("Sort options", "Highest excess first");
    expect(cardOrder(container)).toEqual(["Naked", "King Price", "OUTsurance", "Santam"]);

    chooseSort("Sort options", "Lowest price first");
    expect(cardOrder(container)).toEqual(["Naked", "King Price", "OUTsurance", "Santam"]);

    chooseSort("Sort options", "Default order");
    expect(cardOrder(container)).toEqual(["OUTsurance", "Santam", "King Price", "Naked"]);
  });

  it("supports keyboard roving tabindex across excess filter chips", () => {
    carDeck(true);
    const anyBtn = screen.getByRole("button", { name: "Any" }) as HTMLButtonElement;
    const firstLimitBtn = screen.getByRole("button", {
      name: /Up to R2\s*000/,
    }) as HTMLButtonElement;
    expect(anyBtn.tabIndex).toBe(0);
    expect(firstLimitBtn.tabIndex).toBe(-1);

    anyBtn.focus();
    fireEvent.keyDown(anyBtn, { key: "ArrowRight" });
    expect(document.activeElement).toBe(firstLimitBtn);
    expect(firstLimitBtn.tabIndex).toBe(0);
    expect(anyBtn.tabIndex).toBe(-1);
  });

  it("handles medical aid hospital co-payments honestly when some plans omit them", async () => {
    stubClientWidth(900);
    const { container } = render(
      <SectionGrid title="Hospital plans" columns={2}>
        <MedicalAidCard
          productId="discovery-essential-smart"
          category="medical"
          provider="Discovery Health"
          name="Essential Smart"
          monthlyZar={2332}
          admissionCopayZar={8050}
          finePrintCatch="Hospital admission carries an R8 050 upfront payment."
          rank={1}
        />
        <MedicalAidCard
          productId="bestmed-beat1"
          category="medical"
          provider="Bestmed"
          name="Beat1"
          monthlyZar={2712}
          finePrintCatch="Hospital plan only."
          rank={2}
        />
        <MedicalAidCard
          productId="bonitas-bonstart-plus"
          category="medical"
          provider="Bonitas"
          name="BonStart Plus"
          monthlyZar={2189}
          admissionCopayZar={1290}
          finePrintCatch="Network hospital co-payment of R1 290."
          rank={3}
        />
      </SectionGrid>,
    );

    expect(screen.queryByRole("group", { name: "Filter by hospital co-payment limit" })).toBeNull();

    chooseSort("Sort options", "Lowest co-payment first");
    const sortedText = [...container.querySelectorAll("article[data-deck-card]")].map(
      (el) => el.textContent ?? "",
    );
    expect(sortedText[0]).toContain("BonStart Plus");
    expect(sortedText[1]).toContain("Essential Smart");
    expect(sortedText[2]).toContain("Beat1");
  });
});

describe("CompareTableCard excess sorting", () => {
  it("reorders comparison columns by lowest and highest excess per claim", () => {
    const { container } = render(
      <CompareTableCard
        category="insurance"
        productIds={["outsurance-car", "santam-car", "naked-car"]}
      />,
    );

    const headerProviders = () =>
      [...container.querySelectorAll("thead th")].slice(1).map((th) => {
        const text = th.textContent ?? "";
        if (text.includes("Santam")) return "Santam";
        if (text.includes("OUTsurance")) return "OUTsurance";
        return "Naked";
      });

    expect(headerProviders()).toEqual(["OUTsurance", "Santam", "Naked"]);
    chooseSort("Sort comparison columns", "Lowest excess first");
    expect(headerProviders()).toEqual(["Santam", "OUTsurance", "Naked"]);

    chooseSort("Sort comparison columns", "Highest excess first");
    expect(headerProviders()).toEqual(["Naked", "OUTsurance", "Santam"]);
  });
});
