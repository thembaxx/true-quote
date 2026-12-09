// @vitest-environment jsdom
// The controls behind the fixes: loan terms reach home loan years at intake,
// counts step exactly, and money sliders accept an exact typed amount.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IntakeField } from "@/components/intake/IntakeField";
import { PinnedVerdict } from "@/components/PinnedVerdict";
import { Slider } from "@/components/ui/Slider";
import { Stepper } from "@/components/ui/Stepper";

afterEach(() => {
  cleanup();
});

describe("loan term intake", () => {
  it("offers home loan years beyond the personal loan ceiling", () => {
    const onChange = vi.fn();
    render(<IntakeField id="loanTerm" value={undefined} answers={{}} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "20 yr" }));
    expect(onChange).toHaveBeenLastCalledWith(240);
    fireEvent.click(screen.getByRole("button", { name: "30 yr" }));
    expect(onChange).toHaveBeenLastCalledWith(360);
  });
});

describe("Stepper", () => {
  it("steps by one and disables at the bounds", () => {
    const onChange = vi.fn();
    render(
      <Stepper
        label="Children"
        value={0}
        min={0}
        max={2}
        onChange={onChange}
        format={(v) => `${v}`}
      />,
    );
    expect(screen.getByRole("button", { name: "Decrease children" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(screen.getByRole("button", { name: "Increase children" }));
    expect(onChange).toHaveBeenCalledWith(1);
  });
});

describe("PinnedVerdict", () => {
  it("keeps the basis visible with the figure and names the details control", () => {
    const { container } = render(
      <PinnedVerdict
        summary={{
          category: "medical",
          headlineLabel: "Cheapest annual premium",
          headlineZar: 75318,
          cadence: "a year",
          countLabel: "5 plans priced",
          count: 5,
          averageZar: 90000,
          basis: "Premiums only. The year's out-of-pocket care gap is priced separately.",
          source: "medical rate table",
        }}
        onWhatIf={() => {}}
        onJump={() => {}}
      />,
    );
    // The basis appears in the visible row and in the jump button's accessible name.
    expect(container.textContent).toContain("out-of-pocket care gap is priced separately");
    expect(screen.getByRole("button", { name: "Adjust details" })).toBeTruthy();
  });
});

describe("Slider numeric entry", () => {
  it("commits a typed amount and clamps it to the range", () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Loan amount"
        value={50000}
        min={1000}
        max={500000}
        onChange={onChange}
        numeric
      />,
    );
    const input = screen.getByLabelText("Loan amount amount");
    fireEvent.change(input, { target: { value: "75000" } });
    expect(onChange).toHaveBeenLastCalledWith(75000);
    fireEvent.change(input, { target: { value: "9999999" } });
    expect(onChange).toHaveBeenLastCalledWith(500000);
  });

  it("shows the range ends so the ceiling is never silent", () => {
    render(
      <Slider
        label="Term"
        value={24}
        min={6}
        max={72}
        onChange={() => {}}
        format={(v) => `${v} months`}
      />,
    );
    expect(screen.getByText("6 months")).toBeTruthy();
    expect(screen.getByText("72 months")).toBeTruthy();
  });
});
