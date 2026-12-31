// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InlineGpAdjustment } from "@/components/InlineGpAdjustment";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import type { AnnualRerunInputs, GpRequest } from "@/lib/annual-handoff";
import type { InlineOffer } from "@/lib/inline-result";
import { GpSession, AnnualResult, AnnualRequestButton } from "@/components/GpSession";
import { GpComparison } from "@/components/DecisionTools";
import * as flags from "@/lib/view-flags";

function offer(productId: string): InlineOffer {
  const plan = MEDICAL_PLANS.find((plan) => plan.id === productId)!;
  return {
    productId,
    category: "medical",
    provider: plan.scheme,
    name: plan.plan,
    monthlyZar: 1000,
    finePrintCatch: plan.finePrintCatch,
  };
}

const annualInputs: AnnualRerunInputs = {
  children: 2,
  adults: 2,
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 2,
  chronicMonthlyZar: 900,
  admissionsPerYear: 1,
};
const plans = [
  offer("bonitas-bonstart-plus"),
  offer("medihelp-medmove"),
  offer(
    MEDICAL_PLANS.find((plan) => !["bonitas-bonstart-plus", "medihelp-medmove"].includes(plan.id))!
      .id,
  ),
];

function mount(enabled = true, expanded = enabled, adaptive = enabled) {
  vi.spyOn(flags, "viewPolicy").mockReturnValue({
    adaptiveGp: adaptive,
    builderOnly: true,
  });
  const send = vi.fn(() => true);
  render(
    <GpSession
      enabled={enabled}
      turnId="original"
      offers={plans}
      inputs={annualInputs}
      recorded={4}
      send={send}
    >
      <InlineGpAdjustment
        best={plans[0]}
        offers={plans}
        initial={4}
        recorded={4}
        adaptive={adaptive}
      />
      {expanded && <GpComparison offers={plans} />}
      <AnnualRequestButton />
    </GpSession>,
  );
  return send;
}
function inlinePair() {
  return screen.getByRole("group", { name: "Plans to compare" });
}
function inlineCounts() {
  return within(inlinePair().closest("[data-inline-adjustment]") as HTMLElement);
}

describe("GP session", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    cleanup();
    sessionStorage.clear();
  });
  it("keeps optional GP controls folded until requested and restores nonzero visits", () => {
    const preview = (initial: number) => (
      <InlineGpAdjustment
        best={plans[0]}
        offers={plans}
        initial={initial}
        onVisitsChange={vi.fn()}
      />
    );
    const view = render(preview(0));
    const toggle = screen.getByRole("button", { name: /Compare yearly costs/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(screen.getByLabelText("GP visits per year")).toBeTruthy();
    view.unmount();
    render(preview(4));
    expect(
      screen.getByRole("button", { name: /Compare yearly costs/ }).getAttribute("aria-expanded"),
    ).toBe("true");
    expect((screen.getByLabelText("GP visits per year") as HTMLInputElement).value).toBe("4");
  });
  it("keeps the chosen pair and shares the edited count into a full-care request", () => {
    const send = mount();
    expect(inlinePair().textContent).toContain(plans[0].finePrintCatch);
    expect(inlineCounts().getAllByLabelText("GP visits per year")).toHaveLength(1);
    fireEvent.change(within(inlinePair()).getByLabelText("GP plan 2"), {
      target: { value: plans[2].productId },
    });
    expect(screen.queryByText("Review full-year inputs")).toBeNull();
    fireEvent.click(inlineCounts().getByRole("button", { name: "Increase gp visits a year" }));
    const expanded = screen.getByRole("region", { name: "GP scenario comparison" });
    expect(within(expanded).getByRole("region", { name: "What changed" }).textContent).toContain(
      "GP visits: 4 visits → 5 visits",
    );
    expect(screen.getByText("GP visits per year, 5")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Recalculate the full year" })[1]!);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "original",
        ids: [plans[0].productId, plans[2].productId],
        visits: 5,
        revision: 0,
        care: {
          gpVisitsPerYear: 5,
          specialistVisitsPerYear: 2,
          chronicMonthlyZar: 900,
          admissionsPerYear: 1,
        },
      }),
    );
    fireEvent.click(inlineCounts().getByText("Reset to 4 visits"));
    expect(screen.getByText("GP visits per year, 4")).toBeTruthy();
  });
  it("restores the chosen pair and draft after reopening", () => {
    mount();
    fireEvent.change(within(inlinePair()).getByLabelText("GP plan 2"), {
      target: { value: plans[2].productId },
    });
    fireEvent.click(inlineCounts().getByRole("button", { name: "Increase gp visits a year" }));
    expect(sessionStorage.getItem("truequote.whatif.original.gp-selection")).toBe(
      JSON.stringify({ ids: [plans[0].productId, plans[2].productId] }),
    );
    cleanup();
    mount();
    expect((within(inlinePair()).getByLabelText("GP plan 2") as HTMLSelectElement).value).toBe(
      plans[2].productId,
    );
    expect(screen.getByText("GP visits per year, 5")).toBeTruthy();
  });
  it("shares standard-control state without activating the adaptive pilot", () => {
    const send = mount(true, true, false);
    fireEvent.change(within(inlinePair()).getByLabelText("GP plan 2"), {
      target: { value: plans[2].productId },
    });
    fireEvent.click(inlineCounts().getByRole("button", { name: "Increase gp visits a year" }));
    const expandedPair = screen.getByRole("group", { name: "GP comparison pair" });
    expect((within(expandedPair).getByLabelText("GP plan 2") as HTMLSelectElement).value).toBe(
      plans[2].productId,
    );
    const expandedRange = screen.getByRole("slider", { name: /Explore annual difference/ });
    expect((expandedRange as HTMLInputElement).value).toBe("5");
    fireEvent.change(expandedRange, { target: { value: "9" } });
    expect((inlineCounts().getByLabelText("GP visits per year") as HTMLInputElement).value).toBe(
      "9",
    );
    fireEvent.click(inlineCounts().getByText("Recalculate the full year"));
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "original",
        ids: [plans[0].productId, plans[2].productId],
        visits: 9,
        care: expect.objectContaining({ gpVisitsPerYear: 9, specialistVisitsPerYear: 2 }),
      }),
    );
  });
  it("keeps reruns off when disabled", () => {
    const send = mount(false);
    fireEvent.click(
      (
        screen
          .getByLabelText("GP visits per year")
          .closest("[data-inline-adjustment]") as HTMLElement
      ).querySelector('[aria-label="Increase gp visits a year"]')!,
    );
    expect(screen.queryByText("Review full-year inputs")).toBeNull();
    expect(document.querySelector("[data-gp-pair]")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
  it("keeps identity after reordering and names missing results", () => {
    const request: GpRequest = {
      source: "original",
      ids: [plans[0].productId, plans[2].productId],
      visits: 5,
      revision: 1,
      requestId: crypto.randomUUID(),
      care: { gpVisitsPerYear: 5, specialistVisitsPerYear: 0, admissionsPerYear: 0 },
    };
    const offers = plans
      .map((offer, index) => ({ ...offer, annualTotalZar: 100 + index }))
      .reverse();
    const view = render(<AnnualResult request={request} count={5} offers={offers} />);
    expect(view.container.textContent).toMatch(/R100.*R102/);
    expect(screen.queryByLabelText("GP plan 2")).toBeNull();
    view.rerender(<AnnualResult request={request} count={5} offers={offers.slice(1)} />);
    expect(view.container.textContent).toContain("outside the returned results");
    expect(view.container.textContent).not.toContain("R101");
  });
  it("does not treat omitted chronic-medicine spend as R0 in GP views", () => {
    const careWithoutChronic = {
      gpVisitsPerYear: 4,
      specialistVisitsPerYear: 2,
      admissionsPerYear: 1,
    };
    const inputsWithoutChronic: AnnualRerunInputs = {
      children: 2,
      childAges: [8, 8],
      adults: 2,
      ...careWithoutChronic,
    };
    const send = vi.fn((_request: unknown) => true);
    const request: GpRequest = {
      source: "original",
      ids: [plans[0].productId, plans[2].productId],
      visits: 4,
      revision: 1,
      requestId: crypto.randomUUID(),
      care: careWithoutChronic,
    };
    const offers = plans.map((offer, index) => ({ ...offer, annualTotalZar: 6000 + index }));
    vi.spyOn(flags, "viewPolicy").mockReturnValue({
      adaptiveGp: true,
      builderOnly: true,
    });
    render(
      <GpSession
        enabled
        turnId={request.source}
        offers={offers}
        inputs={inputsWithoutChronic}
        recorded={4}
        send={send}
      >
        <InlineGpAdjustment
          best={plans[0]}
          offers={plans}
          initial={4}
          recorded={4}
          adaptive
          annual={inputsWithoutChronic}
        />
        <AnnualResult request={request} count={4} offers={offers} inputs={inputsWithoutChronic} />
      </GpSession>,
    );
    const receipt = screen.getByRole("region", { name: "Recalculated year" });
    const text = receipt.textContent ?? "";
    expect(text).toContain("not specified");
    expect(text).toContain("chronic medicine not specified");
    expect(text).not.toContain("R0 a month");
    expect(text).not.toContain("R0 chronic medicine");
    expect(screen.getByText(/Specialist visits 2; chronic medicine not specified/)).toBeTruthy();
    fireEvent.click(inlineCounts().getByRole("button", { name: "Increase gp visits a year" }));
    fireEvent.click(inlineCounts().getByText("Review full-year inputs"));
    expect(inlineCounts().getByText(/GP visits change from 4 to 5/)).toBeTruthy();
    fireEvent.click(within(receipt).getByRole("button", { name: "Recalculate the full year" }));
    expect(send).toHaveBeenCalledTimes(1);
    const sent = send.mock.calls[0]?.[0] as GpRequest | undefined;
    expect(sent?.care).not.toHaveProperty("chronicMonthlyZar");
  });
  it("edits the next full-year request without changing the original receipt", () => {
    const send = vi.fn(() => true);
    const request: GpRequest = {
      source: "receipt-original",
      ids: [plans[0].productId, plans[2].productId],
      visits: 4,
      revision: 1,
      requestId: crypto.randomUUID(),
      care: {
        gpVisitsPerYear: 4,
        specialistVisitsPerYear: 2,
        chronicMonthlyZar: 900,
        admissionsPerYear: 1,
      },
    };
    const offers = plans.map((offer, index) => ({ ...offer, annualTotalZar: 6000 + index }));
    render(
      <GpSession
        enabled
        turnId={request.source}
        offers={offers}
        inputs={annualInputs}
        recorded={4}
        send={send}
      >
        <AnnualResult request={request} count={4} offers={offers} inputs={annualInputs} />
      </GpSession>,
    );
    const receipt = screen.getByRole("region", { name: "Recalculated year" });
    const original = receipt.querySelector("p")?.textContent;
    const picker = within(receipt).getByRole("group", { name: "Full recalculation pair" });
    fireEvent.change(within(picker).getByLabelText("GP plan 2"), {
      target: { value: plans[1].productId },
    });
    fireEvent.click(
      within(receipt).getByRole("button", { name: "Increase specialist visits a year" }),
    );
    fireEvent.click(within(receipt).getByRole("button", { name: "Recalculate the full year" }));
    expect(receipt.querySelector("p")?.textContent).toBe(original);
    expect(receipt.textContent).toContain(plans[2].name);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        source: request.source,
        ids: [plans[0].productId, plans[1].productId],
        visits: 4,
        requestId: expect.any(String),
        care: {
          gpVisitsPerYear: 4,
          specialistVisitsPerYear: 3,
          chronicMonthlyZar: 900,
          admissionsPerYear: 1,
        },
      }),
    );
  });
});
