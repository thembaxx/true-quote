// @vitest-environment jsdom
// Chart bars are tap targets: on a narrow card a long trend thins to evenly
// spaced returned points (never interpolated) so no bar shrinks below the
// measured 44px budget, while the full series stays available as a list.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ChartCard, type ChartPoint } from "@/components/cards/ChartCard";
import { formatZar } from "@/lib/engine/money";

afterEach(() => {
  cleanup();
});

const points: ChartPoint[] = Array.from({ length: 24 }, (_, index) => ({
  label: `Month ${index * 12}`,
  valueZar: 900000 - index * 30000,
}));

describe("ChartCard tap targets", () => {
  it("marks a supplied threshold without changing the series", () => {
    const { container, rerender } = render(<ChartCard points={points} />);
    expect(container.querySelector("[data-chart-threshold]")).toBeNull();
    const series = container.querySelector("ul")?.textContent;
    rerender(
      <ChartCard
        points={points}
        threshold={{ label: "Benchmark", valueZar: 225000 }}
        showEndpoint
      />,
    );
    expect(container.querySelector("[data-chart-threshold]")).toBeTruthy();
    expect(screen.getByText(/Benchmark/).textContent).toContain(formatZar(225000));
    expect(container.querySelector("ul")?.textContent).toBe(series);
  });

  it("thins a long series to the default tap budget with endpoints kept", () => {
    render(<ChartCard points={points} />);
    // jsdom measures no width, so the initial budget of 8 bars stands.
    const bars = screen.getAllByRole("button");
    expect(bars).toHaveLength(8);
    expect(bars[0].getAttribute("aria-label")).toContain("Month 0");
    expect(bars[bars.length - 1].getAttribute("aria-label")).toContain("Month 276");
  });

  it("selects the tapped bar's exact returned value", () => {
    render(<ChartCard points={points} />);
    const bars = screen.getAllByRole("button");
    fireEvent.click(bars[1]);
    // Index 3 of 24 across 8 picks: round(1 * 23 / 7) = 3 → Month 36, R810 000.
    expect(screen.getByRole("status").textContent).toContain("Month 36");
    expect(screen.getByRole("status").textContent).toContain(formatZar(810000));
  });

  it("scrubs the visible bar while the slider can inspect hidden months", () => {
    render(<ChartCard points={points} />);
    const plot = screen.getByRole("group");
    // Synthetic pointer events have no active hardware pointer in jsdom.
    plot.setPointerCapture = () => {};
    plot.getBoundingClientRect = () => new DOMRect(0, 0, 400, 160);
    const touch = new MouseEvent("pointerdown", { bubbles: true, clientX: 95 });
    Object.defineProperties(touch, {
      pointerType: { value: "touch" },
      isPrimary: { value: true },
    });
    fireEvent(plot, touch);
    expect(screen.getAllByRole("button")[1].getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("status").textContent).toContain("Month 36");
    fireEvent.change(screen.getByRole("slider"), { target: { value: "4" } });
    expect(screen.getByRole("status").textContent).toContain("Month 48");
  });

  it("keeps every point in the assistive list regardless of thinning", () => {
    render(<ChartCard points={points} />);
    const list = document.querySelector("ul.sr-only");
    expect(list?.textContent).toContain(`Month 276: ${formatZar(210000)}`);
    expect(list?.textContent).toContain(`Month 120: ${formatZar(600000)}`);
  });
});
