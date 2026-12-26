// @vitest-environment jsdom
// The annual view's definition must be visible on the card, not only in the
// cadence toggle's hover tooltip: a medical annual figure includes expected
// out-of-pocket care, other families' annual figures do not.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { useDeckRegistration } from "@/components/deck-context";
import type { QuoteCategory } from "@/components/quote-context";
import { writeCadencePreference } from "@/lib/ui-preferences";

/** jsdom has no matchMedia; Motion's reduced-motion probe needs one to render. */
function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn(() => ({
    matches: false,
    media: "",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

function StubCard({
  category,
  productId,
  monthlyZar,
  annualFigureZar,
  provider = "Test Provider",
}: {
  category: QuoteCategory;
  productId: string;
  monthlyZar: number;
  annualFigureZar: number;
  provider?: string;
}) {
  useDeckRegistration({
    productId,
    category,
    monthlyZar,
    finePrintCatch: "catch",
    provider,
    name: productId,
    annualFigureZar,
  });
  return <div>{productId}</div>;
}

function renderDeck(category: QuoteCategory) {
  return render(
    <SectionGrid title="Plans" columns={2}>
      <StubCard category={category} productId="plan-a" monthlyZar={1000} annualFigureZar={12000} />
      <StubCard category={category} productId="plan-b" monthlyZar={1500} annualFigureZar={18000} />
    </SectionGrid>,
  );
}

beforeEach(() => {
  stubMatchMedia();
  writeCadencePreference("monthly");
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("annual definition under the price-period toggle", () => {
  it("states the out-of-pocket clause for medical sections once Annual is showing", () => {
    const { container } = renderDeck("medical");
    expect(container.textContent).not.toContain("Annual = 12 monthly premiums");

    fireEvent.click(screen.getByRole("radio", { name: /Annual/ }));

    expect(container.textContent).toContain(
      "Annual = 12 monthly premiums, plus expected out-of-pocket care for medical aid.",
    );
  });

  it("omits the out-of-pocket clause for insurance sections", () => {
    const { container } = renderDeck("insurance");
    expect(container.textContent).not.toContain("Annual = 12 monthly premiums");

    fireEvent.click(screen.getByRole("radio", { name: /Annual/ }));

    expect(container.textContent).toContain("Annual = 12 monthly premiums.");
    expect(container.textContent).not.toContain("out-of-pocket care for medical aid");
  });
});

describe("SectionGrid mobile deck pager navigation", () => {
  it("advances and rewinds active option via pager buttons and keyboard arrows", () => {
    render(
      <SectionGrid title="Plans" columns={3}>
        <StubCard category="medical" productId="plan-a" monthlyZar={1000} annualFigureZar={12000} />
        <StubCard category="medical" productId="plan-b" monthlyZar={1500} annualFigureZar={18000} />
        <StubCard category="medical" productId="plan-c" monthlyZar={2000} annualFigureZar={24000} />
      </SectionGrid>,
    );

    const status = screen.getByRole("status");
    const prev = screen.getByRole("button", { name: "Previous option" });
    const next = screen.getByRole("button", { name: "Next option" });
    const group = screen.getByRole("group", { name: "Plans" });

    expect(status.textContent).toBe("Option 1 of 3");
    expect((prev as HTMLButtonElement).disabled).toBe(true);
    expect((next as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(next);
    expect(status.textContent).toBe("Option 2 of 3");
    expect((prev as HTMLButtonElement).disabled).toBe(false);

    fireEvent.keyDown(group, { key: "End" });
    expect(status.textContent).toBe("Option 3 of 3");
    expect((next as HTMLButtonElement).disabled).toBe(true);

    fireEvent.keyDown(group, { key: "ArrowLeft" });
    expect(status.textContent).toBe("Option 2 of 3");

    fireEvent.keyDown(group, { key: "Home" });
    expect(status.textContent).toBe("Option 1 of 3");
    expect((prev as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("SectionGrid compare controls", () => {
  it("hides the provider filter row when all cards belong to a single provider", () => {
    renderDeck("medical");
    expect(screen.queryByRole("group", { name: "Filter by provider" })).toBeNull();
  });

  it("hides provider and co-payment chips for eight options or fewer, with one Sort menu", () => {
    const { container } = render(
      <SectionGrid title="Hospital plans" columns={3}>
        <StubCard
          category="medical"
          provider="Discovery Health"
          productId="discovery-essential"
          monthlyZar={2200}
          annualFigureZar={28400}
        />
        <StubCard
          category="medical"
          provider="Discovery Health"
          productId="discovery-coastal"
          monthlyZar={2650}
          annualFigureZar={33200}
        />
        <StubCard
          category="medical"
          provider="Bonitas"
          productId="bonitas-bonessential"
          monthlyZar={1950}
          annualFigureZar={25400}
        />
      </SectionGrid>,
    );

    expect(screen.queryByRole("group", { name: /Filter by/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Sort options/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Sort options/i }));
    fireEvent.click(screen.getByRole("option", { name: "Lowest price first" }));
    const text = container.textContent ?? "";
    expect(text.indexOf("bonitas-bonessential")).toBeLessThan(text.indexOf("discovery-essential"));
  });

  it("keeps provider filtering and roving focus above eight options", () => {
    render(
      <SectionGrid title="Hospital plans" columns={3}>
        {Array.from({ length: 9 }, (_, index) => (
          <StubCard
            key={index}
            category="medical"
            provider={index < 7 ? "Discovery Health" : "Bonitas"}
            productId={`plan-${index + 1}`}
            monthlyZar={1500 + index * 100}
            annualFigureZar={(1500 + index * 100) * 12}
          />
        ))}
      </SectionGrid>,
    );

    const filterGroup = screen.getByRole("group", { name: "Filter by provider" });
    const allButton = within(filterGroup).getByRole("button", { name: /All/ }) as HTMLButtonElement;
    const discoveryButton = within(filterGroup).getByRole("button", {
      name: /Discovery Health/,
    }) as HTMLButtonElement;
    expect(allButton.tabIndex).toBe(0);
    expect(discoveryButton.tabIndex).toBe(-1);
    allButton.focus();
    fireEvent.keyDown(allButton, { key: "ArrowRight" });
    expect(document.activeElement).toBe(discoveryButton);
    expect(discoveryButton.tabIndex).toBe(0);
    fireEvent.click(discoveryButton);
    expect(screen.queryByText("plan-9")).toBeNull();
    expect(screen.queryByText("plan-1")).not.toBeNull();
  });
});
