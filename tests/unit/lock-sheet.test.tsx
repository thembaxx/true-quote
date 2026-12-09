// @vitest-environment jsdom
// The lock/bind sheet's consent contract, in a real DOM: callback consent
// is off by default, the consent choice sits before the button that sends
// it, and the confirm call carries exactly the choice on screen. Run with
// `pnpm test`.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LockQuoteSheet } from "@/components/LockQuoteSheet";
import { QuoteProvider, type LockedQuote } from "@/components/quote-context";
import { DEFAULT_PROFILE } from "@/lib/profile";

const QUOTE: LockedQuote = {
  productId: "medihelp-medmove",
  category: "medical",
  provider: "Medihelp",
  name: "MedMove",
  monthlyZar: 1848,
  decisionId: "decision-test-123",
  finePrintCatch: "Day procedures outside the network leave R13 520 to you.",
};

function renderSheet(quote: LockedQuote = QUOTE) {
  return render(
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      <LockQuoteSheet quote={quote} open onClose={() => {}} profile={DEFAULT_PROFILE} />
    </QuoteProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LockQuoteSheet consent", () => {
  it("defaults callback consent off and says so", () => {
    renderSheet();
    expect(screen.getByText("One callback, only if you ask")).toBeTruthy();
    expect(
      screen.getByText("Off by default. Saving the summary records this choice."),
    ).toBeTruthy();
    const toggle = screen.getByRole("switch");
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });

  it("places the callback choice before the save button that records it", () => {
    renderSheet();
    const heading = screen.getByText("One callback, only if you ask");
    const save = screen.getByRole("button", { name: /Save dated summary/ });
    const position = heading.compareDocumentPosition(save);
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sends callbackRequested=false when the person never turned it on", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      json: async () => ({
        reference: "CC-2026-TEST01",
        at: 1_700_000_000_000,
        callbackRequested: false,
        details: {},
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    renderSheet();
    fireEvent.click(screen.getByRole("button", { name: /Save dated summary/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>;
    expect(body.action).toBe("confirm");
    expect(body.decisionId).toBe("decision-test-123");
    expect(body.callbackRequested).toBe(false);
    await waitFor(() => expect(screen.getByText(/CC-2026-TEST01/)).toBeTruthy());
  });

  it("refuses to save a quote the server never proposed, without calling", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderSheet({ ...QUOTE, decisionId: undefined });
    fireEvent.click(screen.getByRole("button", { name: /Save dated summary/ }));
    await waitFor(() => expect(screen.getByText(/not proposed to the server/)).toBeTruthy());
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
