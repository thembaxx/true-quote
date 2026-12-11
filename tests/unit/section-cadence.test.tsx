// @vitest-environment jsdom
// The annual view's definition must be visible on the card, not only in the
// cadence toggle's hover tooltip: a medical annual figure includes expected
// out-of-pocket care, other families' annual figures do not.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
}: {
  category: QuoteCategory;
  productId: string;
  monthlyZar: number;
  annualFigureZar: number;
}) {
  useDeckRegistration({
    productId,
    category,
    monthlyZar,
    finePrintCatch: "catch",
    provider: "Test Provider",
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

