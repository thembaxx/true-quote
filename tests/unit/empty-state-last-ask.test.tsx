// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EmptyState, isRenewalSeason } from "@/components/EmptyState";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { FILL_INTENT_EVENT, type FillIntentDetail } from "@/lib/refine-event";

afterEach(cleanup);

const composer = <textarea aria-label="What do you want to compare?" />;

describe("comparison entry", () => {
  it("shows four examples and the composer without setup", () => {
    render(<EmptyState composer={composer} />);
    expect(screen.getByRole("heading", { name: "What do you want to compare?" })).toBeTruthy();
    expect(screen.getByRole("textbox")).toBeTruthy();
    const examples = within(
      screen.getByRole("group", { name: "Example comparisons" }),
    ).getAllByRole("button");
    expect(examples).toHaveLength(4);
    expect(examples.map((button) => button.textContent)).toEqual(
      ENTRY_SUGGESTIONS.map((entry) => entry.label),
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("fills the selected example in the composer", () => {
    const prompts: FillIntentDetail[] = [];
    const onFill = (event: Event) => prompts.push((event as CustomEvent<FillIntentDetail>).detail);
    window.addEventListener(FILL_INTENT_EVENT, onFill);
    render(<EmptyState composer={composer} />);
    fireEvent.click(screen.getByRole("button", { name: "Medical aid" }));
    expect(prompts).toEqual([{ promptText: ENTRY_SUGGESTIONS[0].prompt, append: false }]);
    window.removeEventListener(FILL_INTENT_EVENT, onFill);
  });

  it("shows the 2027 renewal link only during December and January", () => {
    const { container } = render(<EmptyState composer={composer} renewalSeason />);
    expect(container.querySelector("[data-renewal-entry]")).toBeTruthy();
    const link = screen.getByRole("link", { name: "Check your 2027 medical aid renewal" });
    expect(link.getAttribute("href")).toBe("/renewal?from=desk");
    expect(screen.getByRole("heading", { name: "What do you want to compare?" })).toBeTruthy();
    expect(screen.getByRole("textbox")).toBeTruthy();

    cleanup();
    const off = render(<EmptyState composer={composer} renewalSeason={false} />);
    expect(off.container.querySelector("[data-renewal-entry]")).toBeNull();
    expect(screen.queryAllByRole("link", { name: /renewal/i })).toHaveLength(0);
    expect(isRenewalSeason(new Date("2026-12-24T10:00:00Z"))).toBe(true);
    expect(isRenewalSeason(new Date("2027-01-15T10:00:00Z"))).toBe(true);
    expect(isRenewalSeason(new Date("2027-06-15T10:00:00Z"))).toBe(false);
    expect(isRenewalSeason(new Date("2027-02-01T10:00:00Z"))).toBe(false);
  });

  it("says who processes the question and links the provider to data usage", () => {
    render(<EmptyState composer={composer} renewalSeason={false} />);
    expect(screen.getByText(/No sign-up\. Your question is processed by/)).toBeTruthy();
    const link = screen.getByRole("link", { name: "Google Gemini" });
    expect(link.getAttribute("href")).toBe("/data-usage");
    expect(screen.queryByText(/Sharing contact details is optional/)).toBeNull();
  });
});
