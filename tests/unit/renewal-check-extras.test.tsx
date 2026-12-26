// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { RenewalCheck } from "@/components/RenewalCheck";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { formatZar } from "@/lib/engine/money";

class TestPointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? "mouse";
    this.isPrimary = init.isPrimary ?? true;
  }
}

beforeAll(() => {
  Object.defineProperty(window, "PointerEvent", {
    value: TestPointerEvent,
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const bonitas = MEDICAL_PLANS.find((plan) => plan.id === "bonitas-bonstart-plus")!;
const squash = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

function pick(label: string, optionName: string) {
  const trigger = screen.getByRole("button", { name: label });
  fireEvent.pointerDown(trigger, {
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    isPrimary: true,
    clientX: 10,
    clientY: 10,
  });
  const option = screen.getByRole("option", { name: optionName });
  fireEvent.pointerMove(document, { pointerId: 1, pointerType: "mouse", clientX: 40, clientY: 80 });
  fireEvent.pointerUp(option, {
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    isPrimary: true,
  });
}

describe("RenewalCheck extras", () => {
  it("shows child age handling and the late-joiner penalty line in the premium breakdown", () => {
    render(<RenewalCheck />);
    pick("Your current medical plan", "Bonitas BonStart Plus");
    pick("Adults on the policy", "1 adult (just me)");
    pick("Child dependants", "1 child");
    fireEvent.change(screen.getByLabelText("Child 1 age"), { target: { value: "26" } });
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "4000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    const body = squash(document.body.textContent ?? "");
    expect(body).toContain("How this premium is built");
    expect(body).toContain("charged the adult rate");
    expect(body).toContain(squash(formatZar(4271)));
    expect(body).toContain("Late-joiner penalty not included");

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Add late-joiner details" }));
    fireEvent.change(screen.getByLabelText("Main member age"), { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText("Years of prior scheme cover"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    const aged = squash(document.body.textContent ?? "");
    expect(aged).toContain("Late-joiner penalty (25%)");
    expect(aged).toContain(squash(formatZar(547.25)));
    expect(aged).toContain("Late-joiner penalty: 25% of the principal");
    expect(aged).toContain(squash(formatZar(4818.25)));
  });

  it("matches a pasted renewal letter only after the person confirms it", () => {
    render(<RenewalCheck />);
    fireEvent.click(screen.getByRole("button", { name: "Start from your renewal letter or card" }));
    fireEvent.change(screen.getByLabelText("Renewal letter or card text"), {
      target: {
        value:
          "Bonitas BonStart Plus\nTotal monthly contribution: R5 236,00\nRenewal date: 1 January 2027",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Match pasted text" }));
    const confirm = screen.getByRole("region", { name: "Confirm letter details" });
    expect(confirm.textContent).toContain("Bonitas BonStart Plus");
    expect(squash(confirm.textContent ?? "")).toContain(squash(formatZar(5236)));
    expect(document.body.textContent).not.toContain("Bonitas BonStart Plus in 2027");
    fireEvent.click(screen.getByRole("button", { name: "Use these details" }));
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    expect(screen.getByRole("heading", { name: "Bonitas BonStart Plus in 2027" })).toBeTruthy();
  });

  it("offers a copyable ask-the-scheme checklist and a print-only switch pack", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<RenewalCheck />);
    pick("Your current medical plan", "Bonitas BonStart Plus");
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "4000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));

    fireEvent.click(screen.getByRole("button", { name: "Ask the scheme" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy questions checklist" }));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toMatch(/^Ask the scheme:\n1\. /);

    expect(screen.queryByRole("region", { name: "Printable switch pack" })).toBeNull();
    fireEvent(window, new Event("beforeprint"));
    await vi.waitFor(() =>
      expect(screen.getByRole("region", { name: "Printable switch pack" })).toBeTruthy(),
    );
    fireEvent(window, new Event("afterprint"));
    await vi.waitFor(() =>
      expect(screen.queryByRole("region", { name: "Printable switch pack" })).toBeNull(),
    );
  });

  it("appends the renewal landing link and can use the native share sheet with copy fallback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const share = vi.fn().mockRejectedValue(new Error("not supported"));
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    render(<RenewalCheck />);
    pick("Your current medical plan", "Bonitas BonStart Plus");
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "4000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    fireEvent.click(screen.getByRole("button", { name: "Share switch pack" }));
    await vi.waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].text).toContain("/renewal?from=pack");
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain("/renewal?from=pack");
  });

  it("shows the catch and the published-table source in the priced result", () => {
    render(<RenewalCheck />);
    pick("Your current medical plan", "Bonitas BonStart Plus");
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "4000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    const resultRegion = screen
      .getByRole("heading", { name: "Bonitas BonStart Plus in 2027" })
      .closest("div")?.parentElement;
    expect(
      within(resultRegion ?? document.body).getByText(new RegExp(bonitas.rateCardVersion)),
    ).toBeTruthy();
    for (const allConditions of screen.queryAllByRole("button", { name: "All conditions" })) {
      fireEvent.click(allConditions);
    }
    expect(squash(document.body.textContent ?? "")).toContain(squash(bonitas.finePrintCatch));
  });
});
