// @vitest-environment jsdom
// The restored whole-card morph's plumbing (plans/017 item 6): a pointer
// tap on a card publishes a turn-scoped offer with no instant flag, a
// keyboard tap publishes instant (plans/028 modality, so the sheet
// suppresses the morph), and the inline ActionButton publishes its turn's
// messageId with sharedMorph false (it is not a card surface, so the sheet
// must not borrow a card rect). Motion's layoutId itself is not observable
// in jsdom (no layout engine), so these assertions read the offer object
// the openers publish — the same object the sheet's morph keys off — plus
// that the sheet opens and closes cleanly in every modality.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MedicalAidCard } from "@/components/cards/MedicalAidCard";
import { ActionButton } from "@/components/cards/ActionButton";
import { OfferDetailSheet } from "@/components/OfferDetailSheet";
import { OfferDetailProvider, useOfferDetail } from "@/components/offer-detail-context";
import { IntakeProvider } from "@/components/quote-context";

function stubMatchMedia(reduced = false) {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn(
    (query: string) =>
      ({
        matches: reduced && query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      }) as unknown,
  );
}

function OfferProbe() {
  const { offer } = useOfferDetail();
  return (
    <div data-testid="offer-probe">
      {offer
        ? [
            offer.productId,
            offer.messageId ?? "-",
            offer.instant ? "instant" : "-",
            offer.sharedMorph === false ? "no-morph" : "-",
          ].join("|")
        : "none"}
    </div>
  );
}

function renderDesk() {
  return render(
    <IntakeProvider chatId={null} messageId="turn-1" onSubmit={() => {}}>
      <OfferDetailProvider>
        <MedicalAidCard
          productId="plan-1"
          category="medical"
          provider="Discovery Health"
          name="KeyCare Plus"
          monthlyZar={1950}
          finePrintCatch="Network hospital only."
          rank={1}
        />
        <ActionButton
          label="See the Medihelp option"
          category="medical"
          productId="plan-2"
          productName="MedMove"
          provider="Medihelp"
          monthlyZar={1848}
          finePrintCatch="Day procedures outside the network leave R13 520 to you."
        />
        <OfferProbe />
        <OfferDetailSheet />
      </OfferDetailProvider>
    </IntakeProvider>,
  );
}

const viewDetails = () =>
  screen.getByRole("button", { name: /View details for Discovery Health KeyCare Plus/ });

async function openAndExpect(probe: string) {
  await waitFor(() => expect(screen.getByTestId("offer-probe").textContent).toBe(probe));
  expect(screen.getByRole("button", { name: /Shortlist quote for/ })).toBeTruthy();
}

async function closeSheet() {
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.getByTestId("offer-probe").textContent).toBe("none"));
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
});

describe("offer detail morph plumbing", () => {
  it("publishes a turn-scoped, morphing offer on a pointer tap and closes cleanly", async () => {
    renderDesk();
    const button = viewDetails();
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    await openAndExpect("plan-1|turn-1|-|-");
    // The sheet carries the card's own catch (the card behind it shows the
    // same line, so there are two), before the shortlist action.
    expect(screen.getAllByText("Network hospital only.")).toHaveLength(2);
    await closeSheet();
  });

  it("marks a keyboard-activated open instant, then a pointer tap morphs again", async () => {
    renderDesk();
    const button = viewDetails();
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.click(button);
    await openAndExpect("plan-1|turn-1|instant|-");
    await closeSheet();

    fireEvent.pointerDown(button);
    fireEvent.click(button);
    await openAndExpect("plan-1|turn-1|-|-");
    await closeSheet();
  });

  it("publishes messageId with sharedMorph false from the inline action, and still opens", async () => {
    renderDesk();
    const action = screen.getByRole("button", { name: /See the Medihelp option/ });
    fireEvent.pointerDown(action);
    fireEvent.click(action);
    await openAndExpect("plan-2|turn-1|-|no-morph");
    await closeSheet();
  });

  it("marks a keyboard-activated inline action instant as well", async () => {
    renderDesk();
    const action = screen.getByRole("button", { name: /See the Medihelp option/ });
    fireEvent.keyDown(action, { key: "Enter" });
    fireEvent.click(action);
    await openAndExpect("plan-2|turn-1|instant|no-morph");
    await closeSheet();
  });
});
