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

/** Opens the named select and drags the press onto the option, as the desk's select expects. */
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

describe("RenewalCheck", () => {
  it("asks for a plan and a real premium before showing any figure", () => {
    render(<RenewalCheck />);
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    expect(screen.getByRole("alert").textContent).toContain("Choose your current plan");

    pick("Your current medical plan", "Bonitas BonStart Plus");
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    expect(screen.getByRole("alert").textContent).toContain("monthly amount you pay now");
    expect(screen.queryByRole("heading", { name: /in 2027/ })).toBeNull();
  });

  it("shows the catch before the 2027 figure, the household price and the delta from today", () => {
    render(<RenewalCheck />);
    pick("Your current medical plan", "Bonitas BonStart Plus");
    pick("Adults on the policy", "2 adults");
    pick("Child dependants", "1 child");
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "4000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));

    expect(screen.getByRole("heading", { name: "Bonitas BonStart Plus in 2027" })).toBeTruthy();
    const catchBlock = screen.getByText("The catch").closest("div")!;
    expect(squash(catchBlock.textContent ?? "")).toContain(bonitas.finePrintCatch);

    expect(squash(document.body.textContent ?? "")).toContain(squash(formatZar(5236)));
    expect(squash(document.body.textContent ?? "")).toContain(
      squash(
        `You said ${formatZar(4000)} a month. Up ${formatZar(1236)} a month, up ${formatZar(14832)} a year.`,
      ),
    );
    expect(screen.getAllByText(/2 adults and 1 child/).length).toBeGreaterThan(0);
    expect(screen.getByText(/The desk holds no sourced switch cut-off date/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open the scheme table/ }).getAttribute("href")).toBe(
      bonitas.sourceUrl,
    );
    expect(screen.queryByRole("link", { name: "What these tables cannot answer yet" })).toBeNull();
  });

  it("leads every alternative with its catch and says these are table figures, not recommendations", () => {
    render(<RenewalCheck />);
    pick("Your current medical plan", "Bonitas BonStart Plus");
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "5200" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));

    const section = screen.getByRole("heading", {
      name: "Other plans in these published tables",
    }).parentElement!;
    const items = within(section).getAllByRole("listitem");
    expect(items.length).toBe(MEDICAL_PLANS.length - 1);
    for (const item of items) {
      expect(item.textContent).toContain("The catch:");
    }
    expect(
      screen.getAllByText(/These are table figures, not recommendations/).length,
    ).toBeGreaterThan(0);
  });

  it("states what it cannot answer when the plan is not in the tables, and still prices the household", () => {
    render(<RenewalCheck />);
    pick("Your current medical plan", "My plan is not in these tables");
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "4500" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));

    expect(screen.getByRole("heading", { name: "Your plan is not in these tables" })).toBeTruthy();
    expect(screen.getByText(/cannot state the 2027 increase for your plan/)).toBeTruthy();
    expect(screen.getByText("Ask the scheme").closest("details")?.open).toBe(false);
    const section = screen.getByRole("heading", {
      name: "Published 2027 tables for this household",
    }).parentElement!;
    expect(within(section).getAllByRole("listitem").length).toBe(MEDICAL_PLANS.length);
  });

  it("reads rand amounts typed with grouping commas or a decimal comma", () => {
    render(<RenewalCheck />);
    pick("Your current medical plan", "Bonitas BonStart Plus");
    const premium = screen.getByLabelText("What you pay now a month (R)");
    fireEvent.change(premium, { target: { value: "R5,200" } });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    expect(squash(document.body.textContent ?? "")).toContain(
      squash(`You said ${formatZar(5200)} a month.`),
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("What you pay now a month (R)"), {
      target: { value: "5 200,50" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check my renewal" }));
    expect(squash(document.body.textContent ?? "")).toContain(
      squash(`You said ${formatZar(5200.5)} a month.`),
    );
  });

  it("offers the switch pack with no account and no phone number", async () => {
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

    fireEvent.click(screen.getByRole("button", { name: "Copy switch pack" }));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied.split("\n")[1]).toBe(`The catch: ${bonitas.finePrintCatch}`);
    expect(copied).toContain("The desk holds no sourced switch cut-off date");
    await vi.waitFor(() => expect(screen.getByRole("status").textContent).toContain("Copied"));
    expect(screen.getByText(/No account and no phone number\./)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Share on WhatsApp" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Preview switch pack" }));
    const preview = screen.getByLabelText("Switch pack text");
    expect(preview.textContent).toBe(copied);
    fireEvent.click(screen.getByRole("button", { name: "Hide switch pack preview" }));
    expect(screen.queryByLabelText("Switch pack text")).toBeNull();
  });

  it("prefills a valid ?plan query param, rejects unknown ids, and tags ?from=desk", () => {
    const originalUrl = window.location.href;
    try {
      window.history.replaceState({}, "", `/renewal?from=desk&plan=${bonitas.id}`);
      const view = render(<RenewalCheck />);
      expect(
        view.container.querySelector("[data-renewal-source]")?.getAttribute("data-renewal-source"),
      ).toBe("desk");
      expect(
        screen.getByRole("button", { name: "Your current medical plan" }).textContent,
      ).toContain("Bonitas BonStart Plus");
      view.unmount();

      window.history.replaceState({}, "", "/renewal?plan=not-a-real-plan");
      render(<RenewalCheck />);
      expect(
        screen.getByRole("button", { name: "Your current medical plan" }).textContent,
      ).toContain("Choose your plan");
    } finally {
      window.history.replaceState({}, "", originalUrl);
    }
  });

  it("shows arithmetic rand step chips only after the user enters an amount", () => {
    render(<RenewalCheck />);
    expect(screen.queryByRole("group", { name: "Adjust monthly amount" })).toBeNull();

    const premium = screen.getByLabelText("What you pay now a month (R)") as HTMLInputElement;
    fireEvent.change(premium, { target: { value: "4000" } });
    fireEvent.click(screen.getByRole("button", { name: "+R500" }));
    expect(premium.value).toBe("4500");
    fireEvent.click(screen.getByRole("button", { name: "-R100" }));
    expect(premium.value).toBe("4400");
  });
});
