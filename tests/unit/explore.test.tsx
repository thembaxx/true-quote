// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { monthlyGap, compareGp } from "@/lib/engine/explore";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { eventShareCents } from "@/lib/engine/medical";
import { DecisionTools } from "@/components/DecisionTools";
import { isConceptualOnly } from "@/lib/requirements";
import { PartnerReview } from "@/components/PartnerReview";
import { OfferGuide } from "@/components/OfferGuide";
import { IntentBar } from "@/components/IntentBar";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});
const offers = MEDICAL_PLANS.map((p) => ({
  productId: p.id,
  provider: p.scheme,
  name: p.plan,
  category: "medical" as const,
  monthlyZar: 1000,
  finePrintCatch: p.finePrintCatch,
}));
it("compares monthly amounts in cents and rejects invalid input", () => {
  expect(monthlyGap(300.1, "300,11")).toBe(-0.01);
  expect(monthlyGap(300, "0")).toBe(300);
  expect(monthlyGap(300, "300")).toBe(0);
  for (const s of ["", "-1", "1e2", "1.111", "100000001"]) expect(monthlyGap(300, s)).toBeNull();
});
it("reports the first strictly cheaper visit after an exact tie", () => {
  const shares = MEDICAL_PLANS.map((p) => eventShareCents(p, "gp_visit"));
  const low = shares.indexOf(Math.min(...shares)),
    high = shares.indexOf(Math.max(...shares));
  const a = { ...offers[low], monthlyZar: 1000 + (shares[high] - shares[low]) / 100 };
  const b = offers[high];
  const tie = compareGp(a, b, 12)!;
  expect(tie.tie).toBe(12);
  expect(tie.switchAt).toBe(13);
  expect(tie.first).toBe(tie.second);
  expect(compareGp(b, a, 13)!.initiallyHigher).toBe(a.productId);
  expect(compareGp(a, b, 24)!.first).toBeLessThan(compareGp(a, b, 24)!.second);
  expect(compareGp(a, a, 0)).toBeNull();
  expect(compareGp({ ...a, productId: "missing" }, b, 0)).toBeNull();
  for (const n of [-1, 0.5, 25]) expect(compareGp(a, b, n)).toBeNull();
});
function setup() {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const send = vi.fn();
  render(
    <>
      <DecisionTools
        storageKey="truequote.gp.session.test"
        offers={offers.slice(0, 2)}
        inputs={[]}
        caveats={[]}
      />
      <IntentBar busy={false} streaming={false} dock="docked" onSubmit={send} onStop={() => {}} />
    </>,
  );
  return send;
}
it("keeps the draft and refers to the selected offer without making the amount a user input", async () => {
  const send = setup();
  const input = screen.getByLabelText("Ask a follow-up");
  fireEvent.change(input, { target: { value: "Explain this." } });
  fireEvent.click(screen.getByText("Ask about a figure or check my budget"));
  fireEvent.click(screen.getByRole("button", { name: "Offer" }));
  fireEvent.click(
    screen.getByRole("option", { name: `${offers[1].provider} · ${offers[1].name}` }),
  );
  fireEvent.click(await screen.findByRole("button", { name: /Monthly cost/ }));
  expect(send).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(input);
  fireEvent.keyDown(input, { key: "Enter" });
  expect(send).toHaveBeenCalledWith(
    "Regarding " + offers[1].provider + " " + offers[1].name + " (Monthly cost)\nExplain this.",
  );
});
it("restores a kept visit count", async () => {
  setup();
  fireEvent.click(screen.getByText("Ask about a figure or check my budget"));
  fireEvent.click(screen.getByText(/Can GP visits/));
  const slider = (await screen.findByLabelText("GP visits per year")) as HTMLInputElement;
  fireEvent.change(slider, { target: { value: "7" } });
  fireEvent.click(screen.getByText("Keep scenario"));
  fireEvent.change(slider, { target: { value: "2" } });
  fireEvent.click(screen.getByText("Restore"));
  expect(slider.value).toBe("7");
});

it("routes questions based on intent even when a referenced field contains a pricing word", () => {
  const prefix = "Regarding Scheme Plan (Annual premium)\n";
  expect(isConceptualOnly(prefix + "Explain this simply.")).toBe(true);
  expect(isConceptualOnly(prefix + "How do the other options compare?")).toBe(false);
});
it("keeps missing charges distinct from zero when filtering", async () => {
  render(
    <DecisionTools
      inputs={[]}
      caveats={[]}
      offers={[
        { ...offers[0], attributes: { gpCopayZar: 0 } },
        offers[1],
        { ...offers[2], attributes: { gpCopayZar: 50 } },
      ]}
    />,
  );
  fireEvent.click(screen.getByText("Ask about a figure or check my budget"));
  fireEvent.click(await screen.findByText("Compare with what I pay and set limits"));
  const limit = screen.getByLabelText("GP co-payment limit (R)");
  fireEvent.change(limit, { target: { value: "0" } });
  expect(screen.getByText(/1 of 3 options match/)).toBeTruthy();
  fireEvent.change(limit, { target: { value: "50" } });
  expect(screen.getByText(/2 of 3 options match/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Monthly payment limit (R)"), {
    target: { value: "999" },
  });
  expect(screen.getByText(/0 of 3 options match/)).toBeTruthy();
});

it("reopens a named GP scenario after remount", async () => {
  setup();
  fireEvent.click(screen.getByText("Ask about a figure or check my budget"));
  fireEvent.click(screen.getByText(/Can GP visits/));
  fireEvent.change(await screen.findByLabelText("GP visits per year"), {
    target: { value: "9" },
  });
  fireEvent.change(screen.getByLabelText("Scenario name"), { target: { value: "More visits" } });
  fireEvent.click(screen.getByText("Keep scenario"));
  cleanup();
  setup();
  fireEvent.click(screen.getByText("Ask about a figure or check my budget"));
  fireEvent.click(screen.getByText(/Can GP visits/));
  expect(await screen.findByDisplayValue("More visits")).toBeTruthy();
  fireEvent.click(screen.getByText("Restore"));
  expect((screen.getByLabelText("GP visits per year") as HTMLInputElement).value).toBe("9");
});
it("uses the original charge in each language", () => {
  for (const [lang, name] of [
    ["af", "Afrikaans"],
    ["zu", "isiZulu"],
    ["xh", "isiXhosa"],
    ["en", "English"],
  ] as const) {
    const { unmount } = render(
      <OfferGuide offer={{ ...offers[0], attributes: { gpCopayZar: 123 } }} />,
    );
    fireEvent.click(screen.getByText("Explain in my language"));
    fireEvent.click(screen.getByRole("button", { name: "Short guide" }));
    fireEvent.click(screen.getByRole("option", { name }));
    expect(screen.getByText(/R123/).closest("[lang]")?.getAttribute("lang")).toBe(lang);
    unmount();
  }
});
it("keeps the partner's recorded response out of the shared preview", () => {
  render(<PartnerReview quotes={[{ ...offers[0], savedAt: 123 }]} />);
  fireEvent.click(screen.getByText("Review with a partner"));
  fireEvent.click(screen.getByText("Share a text copy instead"));
  fireEvent.click(screen.getByRole("button", { name: "My priority" }));
  fireEvent.click(screen.getByRole("option", { name: "Lower monthly payment" }));
  const preview = screen.getByLabelText("Partner preview") as HTMLTextAreaElement;
  const initial = preview.value;
  fireEvent.click(screen.getByRole("button", { name: "Partner’s reply" }));
  const replyList = screen.getByRole("listbox", { name: "Partner’s reply" });
  fireEvent.click(within(replyList).getByRole("option", { name: "Fewer restrictions" }));
  expect(screen.getByText(/Your priorities differ/)).toBeTruthy();
  expect(preview.value).toBe(initial);
});
