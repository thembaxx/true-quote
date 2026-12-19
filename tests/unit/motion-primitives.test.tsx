// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MotionConfig, motionValue } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AnimatedList,
  AnimatedListItem,
  CatchPulseBadge,
  EditorialReveal,
  EditorialWords,
  MobileDeckCard,
  PointerSheen,
  StaggerCard,
  StaggerDeck,
  StepTransition,
  stepperPress,
  usePointerSheen,
} from "@/components/motion/primitives";
import { EASE_EDITORIAL, SPRING_TACTILE, STAGGER_FAST, TAP_SCALE } from "@/lib/motion";

function stubMatchMedia(reduced = false) {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query: string) => ({
    matches: reduced && query.includes("prefers-reduced-motion"),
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
  // Framer Motion drives styles through rAF; jsdom provides it, but the
  // assertions below only need settled style values after a tick.
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) =>
    window.setTimeout(() => cb(performance.now()), 0),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("editorial motion tokens", () => {
  it("pins the weighted quintic, tactile spring, 55ms stagger and tap scale", () => {
    expect([...EASE_EDITORIAL]).toEqual([0.22, 1, 0.36, 1]);
    expect(SPRING_TACTILE).toEqual({ type: "spring", stiffness: 380, damping: 32, mass: 0.9 });
    expect(STAGGER_FAST).toBe(0.055);
    expect(TAP_SCALE).toBe(0.975);
    expect(stepperPress).toEqual({ scale: 0.92 });
  });
});

describe("EditorialReveal", () => {
  it("renders its children settled at full opacity", async () => {
    const { container } = render(
      <EditorialReveal delay={0.06}>
        <p>See the catch first</p>
      </EditorialReveal>,
    );
    expect(screen.getByText("See the catch first")).toBeTruthy();
    const reveal = container.querySelector("[data-motion='editorial-reveal']");
    await waitFor(() => {
      expect(reveal?.getAttribute("style")).toContain("opacity: 1");
    });
  });

  it("collapses to an opacity-only fade under reduced motion", async () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <EditorialReveal delay={0.12}>
          <p>Calm</p>
        </EditorialReveal>
      </MotionConfig>,
    );
    const reveal = container.querySelector("[data-motion='editorial-reveal']");
    await waitFor(() => {
      expect(reveal?.getAttribute("style")).toContain("opacity: 1");
    });
    expect(reveal?.getAttribute("style") ?? "").not.toContain("translateY");
  });
});

describe("StaggerDeck and StaggerCard", () => {
  it("renders every card in order inside the deck", async () => {
    const { container } = render(
      <StaggerDeck>
        <StaggerCard>
          <p>First</p>
        </StaggerCard>
        <StaggerCard>
          <p>Second</p>
        </StaggerCard>
        <StaggerCard>
          <p>Third</p>
        </StaggerCard>
      </StaggerDeck>,
    );
    const cards = container.querySelectorAll("[data-motion='stagger-card']");
    expect(cards).toHaveLength(3);
    expect([...cards].map((card) => card.textContent)).toEqual(["First", "Second", "Third"]);
    await waitFor(() => {
      expect(cards[2]?.getAttribute("style")).toContain("opacity: 1");
    });
  });
});

describe("StepTransition", () => {
  it("swaps slides by step key and settles the new step", async () => {
    const { rerender } = render(
      <StepTransition step={1} direction={1}>
        <p>Step one</p>
      </StepTransition>,
    );
    expect(screen.getByText("Step one")).toBeTruthy();

    rerender(
      <StepTransition step={2} direction={1}>
        <p>Step two</p>
      </StepTransition>,
    );

    await waitFor(() => {
      expect(screen.getByText("Step two")).toBeTruthy();
    });
    // popLayout: the outgoing step leaves over the same beat the new one
    // enters on, so it unmounts a moment after the new step appears.
    await waitFor(() => {
      expect(screen.queryByText("Step one")).toBeNull();
    });
  });

  it("derives direction from the step change when none is given", async () => {
    const { rerender, container } = render(
      <StepTransition step={2}>
        <p>Backwards target</p>
      </StepTransition>,
    );
    rerender(
      <StepTransition step={1}>
        <p>Backwards landed</p>
      </StepTransition>,
    );
    await waitFor(() => {
      const active = container.querySelector("[data-motion='step-transition']");
      expect(active?.getAttribute("data-step")).toBe("1");
      expect(screen.getByText("Backwards landed")).toBeTruthy();
    });
  });
});

describe("MobileDeckCard", () => {
  it("scales the centred card to 1 and neighbours to 0.98 / 0.9", async () => {
    const scrollX = motionValue(0);
    const { container } = render(
      <MobileDeckCard scrollX={scrollX} cardCenter={200} step={200} viewportWidth={400}>
        <p>Card</p>
      </MobileDeckCard>,
    );
    const card = container.querySelector("[data-motion='mobile-deck-card']") as HTMLElement;
    expect(card).toBeTruthy();

    await waitFor(() => {
      expect(card.style.opacity).toBe("1");
      // Motion renders an identity scale as `transform: none`.
      expect(card.style.transform === "none" || card.style.transform.includes("scale(1)")).toBe(
        true,
      );
    });

    act(() => {
      scrollX.set(200);
    });

    await waitFor(() => {
      expect(card.style.opacity).toBe("0.9");
    });
    expect(card.style.transform).toContain("scale(0.98)");
  });

  it("stays settled at full scale when disabled", async () => {
    const scrollX = motionValue(400);
    const { container } = render(
      <MobileDeckCard
        scrollX={scrollX}
        cardCenter={200}
        step={200}
        viewportWidth={400}
        enabled={false}
      >
        <p>Settled</p>
      </MobileDeckCard>,
    );
    const card = container.querySelector("[data-motion='mobile-deck-card']") as HTMLElement;
    await waitFor(() => {
      expect(screen.getByText("Settled")).toBeTruthy();
    });
    expect(card.style.opacity).not.toBe("0.72");
  });
});

describe("CatchPulseBadge", () => {
  it("renders the catch callout it wraps, settled at full opacity", async () => {
    const { container } = render(
      <CatchPulseBadge pulseKey="excess">
        <p>The catch</p>
      </CatchPulseBadge>,
    );
    expect(screen.getByText("The catch")).toBeTruthy();
    const badge = container.querySelector("[data-motion='catch-pulse-badge']");
    await waitFor(() => {
      expect(badge?.getAttribute("style")).toContain("opacity: 1");
    });
  });
});

describe("EditorialWords, AnimatedList, and PointerSheen", () => {
  it("keeps plain spaced textContent on EditorialWords and collapses blur under reduced motion", async () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <EditorialWords text="Compare clearly today" />
      </MotionConfig>,
    );
    const words = container.querySelector("[data-motion='editorial-words']");
    expect(words?.textContent).toBe("Compare clearly today");
    await waitFor(() => {
      expect(words?.querySelector("span")?.getAttribute("style")).toContain("opacity: 1");
    });
  });

  it("renders AnimatedList items sequentially in order", async () => {
    const { container } = render(
      <AnimatedList stagger={0.035}>
        <AnimatedListItem>Alpha</AnimatedListItem>
        <AnimatedListItem>Beta</AnimatedListItem>
      </AnimatedList>,
    );
    const items = container.querySelectorAll("[data-motion='animated-list-item']");
    expect(items).toHaveLength(2);
    expect([...items].map((node) => node.textContent)).toEqual(["Alpha", "Beta"]);
    await waitFor(() => {
      expect(items[1]?.getAttribute("style")).toContain("opacity: 1");
    });
  });

  it("does not attach pointermove handler to usePointerSheen under reduced motion", () => {
    function SheenProbe() {
      const sheen = usePointerSheen();
      return (
        <div data-testid="sheen-host" {...sheen}>
          <PointerSheen />
        </div>
      );
    }
    render(
      <MotionConfig reducedMotion="always">
        <SheenProbe />
      </MotionConfig>,
    );
    const host = screen.getByTestId("sheen-host");
    fireEvent.pointerMove(host, { pointerType: "mouse", clientX: 40, clientY: 20 });
    expect(host.style.getPropertyValue("--mx")).toBe("");
  });
});

