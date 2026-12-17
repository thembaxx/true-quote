// @vitest-environment jsdom
// The entry proof receipt is a specimen, not a quote or an action: it leads
// with the catch, restates one real published rate-table row, names its source
// and carries no button or link that could read as an offer.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EntryProofReceipt } from "@/components/EntryProofReceipt";
import { ENTRY_PROOF } from "@/lib/entry-proof";
import { formatZar } from "@/lib/engine/money";

function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn(() => ({
    matches: false,
    media: "",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

afterEach(() => {
  cleanup();
});

describe("EntryProofReceipt", () => {
  it("leads with the catch, shows the published row and calls itself a specimen", () => {
    stubMatchMedia();
    render(<EntryProofReceipt />);
    const brief = screen.getByRole("complementary", { name: "Rate-table specimen" });
    const text = brief.textContent ?? "";

    expect(text).toContain(ENTRY_PROOF.provider);
    expect(text).toContain(ENTRY_PROOF.plan);
    expect(text).toContain(ENTRY_PROOF.catchLead);
    expect(text).toContain(formatZar(ENTRY_PROOF.monthlyZar));
    expect(text).toContain(ENTRY_PROOF.sourceHost);
    expect(text).toContain(ENTRY_PROOF.effectiveLabel);
    expect(text).toContain("not a quote");

    // Catch before the flattering figure, matching the card rule.
    expect(text.indexOf("The catch")).toBeGreaterThanOrEqual(0);
    expect(text.indexOf("The catch")).toBeLessThan(text.indexOf("Principal member rate"));

    // A specimen has nothing to tap or submit.
    expect(within(brief).queryByRole("button")).toBeNull();
    expect(within(brief).queryByRole("link")).toBeNull();
  });
});
