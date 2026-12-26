// @vitest-environment jsdom
// Smooth layout transitions on the wide grid: filtering a provider out must
// fade the leaving card over its old slot while the survivors glide into the
// gap (the same DOM nodes, moved), and a reorder must glide every card to
// its new slot. Below the grid breakpoint the phone deck keeps swapping
// instantly, and reduced motion keeps only the exit fade. jsdom has no
// layout engine, so the width the section measures is stubbed and the
// assertions read node identity, order and exit timing rather than pixels.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MotionConfig } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MedicalAidCard } from "@/components/cards/MedicalAidCard";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { useDeckLayoutTransitions } from "@/components/deck-context";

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

function planCard(productId: string, provider: string, name: string, rank: number) {
  return (
    <MedicalAidCard
      key={productId}
      productId={productId}
      category="medical"
      provider={provider}
      name={name}
      monthlyZar={1950 + rank * 100}
      finePrintCatch="Network hospital only."
      rank={rank}
    />
  );
}

function renderDeck(large = true) {
  return render(
    <SectionGrid title="Hospital plans" columns={3}>
      {planCard("plan-1", "Discovery Health", "KeyCare Plus", 1)}
      {planCard("plan-2", "Bonitas", "BonEssential", 2)}
      {planCard("plan-3", "Discovery Health", "Evolve", 3)}
      {large &&
        Array.from({ length: 6 }, (_, i) => planCard("extra-" + i, "Bonitas", "Extra " + i, 4 + i))}
    </SectionGrid>,
  );
}

function articleFor(container: HTMLElement, planName: string): Element | undefined {
  return [...container.querySelectorAll("article[data-deck-card]")].find((el) =>
    el.textContent?.includes(planName),
  );
}

function planOrder(container: HTMLElement): string[] {
  return [...container.querySelectorAll("article[data-deck-card]")].map((el) => {
    if (el.textContent?.includes("KeyCare Plus")) return "KeyCare Plus";
    if (el.textContent?.includes("BonEssential")) return "BonEssential";
    return el.textContent?.match(/Extra \d/)?.[0] ?? "Evolve";
  });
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

describe("wide-grid layout transitions when filtering by provider", () => {
  it("fades the leaving card out while survivors keep their DOM nodes", async () => {
    stubClientWidth(900);
    const { container } = renderDeck();
    const keyCare = articleFor(container, "KeyCare Plus");
    const evolve = articleFor(container, "Evolve");
    expect(planOrder(container)).toEqual([
      "KeyCare Plus",
      "BonEssential",
      "Evolve",
      ...Array.from({ length: 6 }, (_, i) => "Extra " + i),
    ]);

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*2/ }));

    // The exit is still running in the same commit, so the leaving card is
    // briefly over its old slot; the survivors are already the same nodes.
    expect(articleFor(container, "BonEssential")).toBeTruthy();
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(articleFor(container, "Evolve")).toBe(evolve);

    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });
    expect(planOrder(container)).toEqual(["KeyCare Plus", "Evolve"]);
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(articleFor(container, "Evolve")).toBe(evolve);
  });

  it("restores filtered cards under All with survivors still in place", async () => {
    stubClientWidth(900);
    const { container } = renderDeck();
    const keyCare = articleFor(container, "KeyCare Plus");

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*2/ }));
    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });

    fireEvent.click(screen.getByRole("button", { name: /All\s*9/ }));

    expect(articleFor(container, "BonEssential")).toBeTruthy();
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(planOrder(container)).toEqual([
      "KeyCare Plus",
      "BonEssential",
      "Evolve",
      ...Array.from({ length: 6 }, (_, i) => "Extra " + i),
    ]);
  });
});

describe("phone deck below the grid breakpoint", () => {
  it("swaps filtered cards with no layout or exit motion", async () => {
    stubClientWidth(375);
    const { container } = renderDeck();
    const keyCare = articleFor(container, "KeyCare Plus");

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*2/ }));

    // No exit runs in the deck (the width gate test below pins the flag
    // off), so removal settles on the next frame rather than after a fade.
    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(planOrder(container)).toEqual(["KeyCare Plus", "Evolve"]);
  });
});

describe("wide-grid layout transitions when cards reorder", () => {
  it("glides the same DOM nodes to their new slots", () => {
    stubClientWidth(900);
    const { container, rerender } = renderDeck(false);
    const keyCare = articleFor(container, "KeyCare Plus");
    const bonEssential = articleFor(container, "BonEssential");
    const evolve = articleFor(container, "Evolve");

    rerender(
      <SectionGrid title="Hospital plans" columns={3}>
        {planCard("plan-3", "Discovery Health", "Evolve", 3)}
        {planCard("plan-2", "Bonitas", "BonEssential", 2)}
        {planCard("plan-1", "Discovery Health", "KeyCare Plus", 1)}
      </SectionGrid>,
    );

    expect(planOrder(container)).toEqual(["Evolve", "BonEssential", "KeyCare Plus"]);
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(articleFor(container, "BonEssential")).toBe(bonEssential);
    expect(articleFor(container, "Evolve")).toBe(evolve);
  });
});

function LayoutProbe() {
  const wide = useDeckLayoutTransitions();
  return <div>{wide ? "layout-transitions: on" : "layout-transitions: off"}</div>;
}

describe("the width gate the cards read", () => {
  it("is on above the 640px grid breakpoint and off at and below it", () => {
    stubClientWidth(641);
    const wide = render(
      <SectionGrid title="Plans" columns={2}>
        <LayoutProbe />
        {planCard("plan-1", "Discovery Health", "KeyCare Plus", 1)}
      </SectionGrid>,
    );
    expect(wide.container.textContent).toContain("layout-transitions: on");
    wide.unmount();

    stubClientWidth(640);
    const narrow = render(
      <SectionGrid title="Plans" columns={2}>
        <LayoutProbe />
        {planCard("plan-1", "Discovery Health", "KeyCare Plus", 1)}
      </SectionGrid>,
    );
    expect(narrow.container.textContent).toContain("layout-transitions: off");
  });
});

describe("wide-grid filtering under reduced motion", () => {
  it("keeps the opacity exit fade and drops layout movement", async () => {
    stubClientWidth(900);
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <SectionGrid title="Hospital plans" columns={3}>
          {planCard("plan-1", "Discovery Health", "KeyCare Plus", 1)}
          {planCard("plan-2", "Bonitas", "BonEssential", 2)}
          {planCard("plan-3", "Discovery Health", "Evolve", 3)}
          {Array.from({ length: 6 }, (_, i) =>
            planCard("extra-" + i, "Bonitas", "Extra " + i, 4 + i),
          )}
        </SectionGrid>
      </MotionConfig>,
    );
    const keyCare = articleFor(container, "KeyCare Plus");

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*2/ }));

    expect(articleFor(container, "BonEssential")).toBeTruthy();
    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(planOrder(container)).toEqual(["KeyCare Plus", "Evolve"]);
  });
});
