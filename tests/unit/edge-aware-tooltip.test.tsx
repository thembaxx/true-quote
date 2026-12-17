// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Slider } from "@/components/ui/Slider";

afterEach(() => cleanup());

describe("Slider edge-aware value label", () => {
  it("places the value over the thumb and clamps it inside the track", () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Speaking speed"
        value={1}
        min={0.6}
        max={1.6}
        step={0.1}
        format={(value) => `${value.toFixed(1)}×`}
        onChange={onChange}
      />,
    );

    const input = screen.getByLabelText("Speaking speed") as HTMLInputElement;
    expect(input.getAttribute("aria-valuetext")).toBe("1.0×");
    expect(screen.getByText("1.0×")).toBeTruthy();
    const track = input.parentElement?.parentElement;
    const tooltip = track?.querySelector<HTMLElement>(".pointer-events-none");
    expect(tooltip?.style.getPropertyValue("--x")).toBe("0.4");

    fireEvent.change(input, { target: { value: "1.6" } });
    expect(onChange).toHaveBeenLastCalledWith(1.6);

    fireEvent.change(input, { target: { value: "0.6" } });
    expect(onChange).toHaveBeenLastCalledWith(0.6);
  });

  it("keeps the exact numeric entry beside a numeric slider", () => {
    render(
      <Slider
        label="Loan amount"
        value={50000}
        min={1000}
        max={500000}
        onChange={() => {}}
        numeric
      />,
    );
    expect(screen.getByLabelText("Loan amount amount")).toBeTruthy();
  });
});
