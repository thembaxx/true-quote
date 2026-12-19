// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toolsForText } from "@/lib/requirements";
import { gateCardFor } from "@/lib/gate-card";
import { EmptyState } from "@/components/EmptyState";
import { FILL_INTENT_EVENT, REFINE_QUERY_EVENT, type FillIntentDetail } from "@/lib/refine-event";

afterEach(cleanup);

const ASK = "Compare car cover for a car worth R250 000.";
const composer = <textarea aria-label="What are you comparing?" />;

describe("comparison entry", () => {
  it.each([
    ["Reuse your last question", ASK],
    ["Can I afford a car loan?", "Can I afford a car loan?"],
  ])("fills the composer without sending when choosing %s", (label, prompt) => {
    const fill = vi.fn();
    const send = vi.fn();
    window.addEventListener(FILL_INTENT_EVENT, fill);
    window.addEventListener(REFINE_QUERY_EVENT, send);
    try {
      render(<EmptyState lastAsk={ASK} composer={composer} />);
      fireEvent.click(screen.getByRole("button", { name: label }));
      expect((fill.mock.calls[0][0] as CustomEvent<FillIntentDetail>).detail.promptText).toBe(
        prompt,
      );
      expect(send).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(FILL_INTENT_EVENT, fill);
      window.removeEventListener(REFINE_QUERY_EVENT, send);
    }
  });

  it("shows the question, the composer and three prompts without setup or a specimen", () => {
    render(<EmptyState composer={composer} />);
    expect(screen.getByRole("heading", { name: "What are you comparing?" })).toBeTruthy();
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(
      within(screen.getByRole("group", { name: "Example comparisons" })).getAllByRole("button"),
    ).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /defaults|last question/ })).toBeNull();
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});

it("routes credit starters to distinct forms with product-specific headings", () => {
  render(<EmptyState composer={composer} />);
  fireEvent.click(screen.getByRole("radio", { name: "Credit" }));
  const starters = within(screen.getByRole("group", { name: "Example comparisons" })).getAllByRole(
    "button",
  );
  const routes = starters.map((button) => {
    const tools = toolsForText(button.textContent);
    const card = gateCardFor({
      tools,
      missing: ["loanAmount"],
      unpriceable: false,
      beyondRange: false,
      network: false,
    });
    return [tools, card?.title];
  });
  expect(routes).toEqual([
    [["calculateCreditOptions"], "Compare personal loans"],
    [["calculateHomeLoanOptions"], "Compare home loans"],
    [["searchCreditCards"], "Compare credit cards by limit"],
    [["calculateCreditCardOptions"], "Pay off a credit card balance"],
  ]);
});

it("updates example prompts when switching between categories", () => {
  render(<EmptyState composer={composer} />);
  expect(
    within(screen.getByRole("group", { name: "Example comparisons" })).getAllByRole("button"),
  ).toHaveLength(3);
  fireEvent.click(screen.getByRole("radio", { name: "Insurance" }));
  expect(
    within(screen.getByRole("group", { name: "Example comparisons" })).getAllByRole("button"),
  ).toHaveLength(5);
  fireEvent.click(screen.getByRole("radio", { name: "Popular" }));
  expect(
    within(screen.getByRole("group", { name: "Example comparisons" })).getAllByRole("button"),
  ).toHaveLength(3);
});
