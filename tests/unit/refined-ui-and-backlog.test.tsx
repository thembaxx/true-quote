// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { UIMessage } from "ai";
import { householdShareText } from "@/lib/share-plan";
import sitemap from "@/app/sitemap";
import { DeckRegistrationProvider } from "@/components/deck-context";
import { OfferCardShell } from "@/components/cards/OfferCardShell";
import { ConversationTools } from "@/components/ConversationTools";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("householdShareText", () => {
  it("leads each part with its catch and includes monthly and 12-month totals", () => {
    const text = householdShareText({
      parts: [
        {
          category: "medical",
          provider: "Acme Health",
          name: "Hospital Plan",
          monthlyZar: 1850,
          annualZar: 24200,
          finePrintCatch: "Network hospitals only.",
        },
        {
          category: "insurance",
          provider: "Shield Cover",
          name: "Comprehensive Auto",
          monthlyZar: 920,
          annualZar: 11040,
          finePrintCatch: "R5 000 excess per claim.",
        },
      ],
      monthlyTotalZar: 2770,
      annualTotalZar: 35240,
    });

    expect(text).toContain("QuoteDesk · Household estimate");
    expect(text).toContain("The catch: Network hospitals only.");
    expect(text).toContain("The catch: R5 000 excess per claim.");
    expect(text).toContain("Monthly total:");
    expect(text).toContain("Next 12 months:");
    expect(text).toContain("Indicative amounts only.");
  });

  it("marks partial household estimates and lists unpriced gaps", () => {
    const text = householdShareText({
      parts: [
        {
          category: "medical",
          provider: "Acme Health",
          name: "Saver",
          monthlyZar: 1500,
          annualZar: 18000,
          finePrintCatch: "Co-payment applies out of network.",
        },
      ],
      unpriced: [{ category: "credit", reason: "Loan amount not provided." }],
      monthlyTotalZar: 1500,
      annualTotalZar: 18000,
    });

    expect(text).toContain("Partial household estimate");
    expect(text).toContain("Not priced in this estimate:");
    expect(text).toContain("Loan: Loan amount not provided.");
    expect(text).toContain("Priced monthly subtotal:");
    expect(text).toContain("Priced 12-month subtotal:");
  });
});

describe("sitemap", () => {
  // 0d5fd84 dropped /limits from the sitemap and updated
  // scripts/agent-readiness-eval.mjs and tests/unit/agent-readiness.test.ts to the
  // six remaining content routes; this duplicate expectation was missed and fails on main.
  it("does not list the /limits route", () => {
    const entries = sitemap();
    expect(entries.some((entry) => entry.url.endsWith("/limits"))).toBe(false);
  });
});

describe("OfferCardShell price difference explainer", () => {
  const rows = [
    {
      productId: "plan-a",
      category: "medical" as const,
      monthlyZar: 1800,
      annualFigureZar: 21600,
      finePrintCatch: "Network hospitals only.",
      provider: "Scheme A",
      name: "Core",
    },
    {
      productId: "plan-b",
      category: "medical" as const,
      monthlyZar: 2250,
      annualFigureZar: 27000,
      finePrintCatch: "Co-payment on specialists.",
      provider: "Scheme B",
      name: "Plus",
    },
  ];

  it("shows exact gap from lowest/next sibling in monthly mode", () => {
    render(
      <DeckRegistrationProvider registerCard={() => () => {}} rows={rows} cadence="monthly">
        <OfferCardShell
          card={{ ...rows[0], rank: 1 }}
          heroCaption="Estimated monthly contribution"
          basis="monthly"
        />
        <OfferCardShell
          card={{ ...rows[1], rank: 2 }}
          heroCaption="Estimated monthly contribution"
          basis="monthly"
        />
      </DeckRegistrationProvider>,
    );

    expect(screen.getByText(/Lowest here · .*450 \/ month less than next/)).toBeTruthy();
    expect(screen.getByText(/450 \/ month more than lowest here/)).toBeTruthy();
  });

  it("switches delta wording to annual when cadence is annual and peers match", () => {
    render(
      <DeckRegistrationProvider registerCard={() => () => {}} rows={rows} cadence="annual">
        <OfferCardShell
          card={{ ...rows[0], annualZar: 21600, rank: 1 }}
          heroCaption="Estimated annual total"
          basis="annual"
        />
        <OfferCardShell
          card={{ ...rows[1], annualZar: 27000, rank: 2 }}
          heroCaption="Estimated annual total"
          basis="annual"
        />
      </DeckRegistrationProvider>,
    );

    expect(screen.getByText(/Lowest here · .*5.?400 \/ year less than next/)).toBeTruthy();
    expect(screen.getByText(/5.?400 \/ year more than lowest here/)).toBeTruthy();
  });
});

describe("ConversationTools located highlight cleanup", () => {
  it("clears previous located attribute on repeat clicks and unmount", () => {
    vi.useFakeTimers();
    const firstTarget = document.createElement("div");
    firstTarget.id = "question-u1";
    firstTarget.scrollIntoView = vi.fn();
    const secondTarget = document.createElement("div");
    secondTarget.id = "question-u2";
    secondTarget.scrollIntoView = vi.fn();
    document.body.append(firstTarget, secondTarget);

    const messages: UIMessage[] = [
      { id: "u1", role: "user", parts: [{ type: "text", text: "First question" }] },
      { id: "u2", role: "user", parts: [{ type: "text", text: "Second question" }] },
    ];

    const { unmount } = render(<ConversationTools messages={messages} afterClose={(fn) => fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /First question/i }));
    expect(firstTarget.dataset.located).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: /Second question/i }));
    expect(firstTarget.dataset.located).toBeUndefined();
    expect(secondTarget.dataset.located).toBe("true");

    unmount();
    expect(secondTarget.dataset.located).toBeUndefined();
    firstTarget.remove();
    secondTarget.remove();
  });
});
