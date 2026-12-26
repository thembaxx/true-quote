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

function renderDeck() {
  return render(
    <SectionGrid title="Hospital plans" columns={3}>
      {planCard("plan-1", "Discovery Health", "KeyCare Plus", 1)}
      {planCard("plan-2", "Bonitas", "BonEssential", 2)}
      {planCard("plan-3", "Discovery Health", "Evolve", 3)}
    </SectionGrid>,
  );
}

// Provider filters only appear above eight options, so the filtering tests
// render nine cards (three providers of three plans).
const BIG_PLANS = [
  ["plan-1", "Discovery Health", "KeyCare Plus"],
  ["plan-2", "Bonitas", "BonEssential"],
  ["plan-3", "Discovery Health", "Evolve"],
  ["plan-4", "Momentum", "Ingwe"],
  ["plan-5", "Discovery Health", "Classic Smart"],
  ["plan-6", "Momentum", "Custom"],
  ["plan-7", "Bonitas", "BonComprehensive"],
  ["plan-8", "Bonitas", "BonSave"],
  ["plan-9", "Momentum", "Extender"],
] as const;

const DISCOVERY_NAMES = ["KeyCare Plus", "Evolve", "Classic Smart"];
const BIG_NAMES = BIG_PLANS.map(([, , name]) => name);

function renderBigDeck() {
  return render(
    <SectionGrid title="Hospital plans" columns={3}>
      {BIG_PLANS.map(([id, provider, name], index) => planCard(id, provider, name, index + 1))}
    </SectionGrid>,
  );
}

function bigOrder(container: HTMLElement): string[] {
  return [...container.querySelectorAll("article[data-deck-card]")].map(
    (el) => BIG_NAMES.find((name) => el.textContent?.includes(name)) ?? "unknown",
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
    return "Evolve";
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
    const { container } = renderBigDeck();
    const keyCare = articleFor(container, "KeyCare Plus");
    const evolve = articleFor(container, "Evolve");
    expect(bigOrder(container)).toEqual(BIG_NAMES);

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*3/ }));

    // The exit is still running in the same commit, so the leaving card is
    // briefly over its old slot; the survivors are already the same nodes.
    expect(articleFor(container, "BonEssential")).toBeTruthy();
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(articleFor(container, "Evolve")).toBe(evolve);

    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });
    expect(articleFor(container, "Ingwe")).toBeUndefined();
    expect(bigOrder(container)).toEqual(DISCOVERY_NAMES);
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(articleFor(container, "Evolve")).toBe(evolve);
  });

  it("restores filtered cards under All with survivors still in place", async () => {
    stubClientWidth(900);
    const { container } = renderBigDeck();
    const keyCare = articleFor(container, "KeyCare Plus");

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*3/ }));
    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });

    fireEvent.click(screen.getByRole("button", { name: /All\s*9/ }));

    expect(articleFor(container, "BonEssential")).toBeTruthy();
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(bigOrder(container)).toEqual(BIG_NAMES);
  });

  it("keeps the provider controls out of a short list", () => {
    stubClientWidth(900);
    renderDeck();
    expect(screen.queryByRole("group", { name: "Filter by provider" })).toBeNull();
  });
});

describe("phone deck below the grid breakpoint", () => {
  it("swaps filtered cards with no layout or exit motion", async () => {
    stubClientWidth(375);
    const { container } = renderBigDeck();
    const keyCare = articleFor(container, "KeyCare Plus");

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*3/ }));

    // No exit runs in the deck (the width gate test below pins the flag
    // off), so removal settles on the next frame rather than after a fade.
    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(bigOrder(container)).toEqual(DISCOVERY_NAMES);
  });
});

describe("wide-grid layout transitions when cards reorder", () => {
  it("glides the same DOM nodes to their new slots", () => {
    stubClientWidth(900);
    const { container, rerender } = renderDeck();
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
          {BIG_PLANS.map(([id, provider, name], index) => planCard(id, provider, name, index + 1))}
        </SectionGrid>
      </MotionConfig>,
    );
    const keyCare = articleFor(container, "KeyCare Plus");

    fireEvent.click(screen.getByRole("button", { name: /Discovery Health\s*3/ }));

    expect(articleFor(container, "BonEssential")).toBeTruthy();
    await waitFor(() => {
      expect(articleFor(container, "BonEssential")).toBeUndefined();
    });
    expect(articleFor(container, "KeyCare Plus")).toBe(keyCare);
    expect(bigOrder(container)).toEqual(DISCOVERY_NAMES);
  });
});
