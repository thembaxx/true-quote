// @vitest-environment jsdom
// DeckSlot holds the placeholder and the real deck in one measured slot:
// the deck arrives under a fading, inert placeholder instead of the old
// same-commit swap that jumped everything below the fold.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DeckSlot } from "@/components/DeckSlot";

afterEach(() => {
  cleanup();
});

describe("DeckSlot", () => {
  it("shows the skeleton accessibly while no deck is present", () => {
    render(<DeckSlot skeleton={<p>placeholder cards</p>}>{null}</DeckSlot>);
    const text = screen.getByText("placeholder cards");
    expect(text.closest('[aria-hidden="true"]')).toBeNull();
  });

  it("fades the skeleton out of the tree when the deck lands in the same slot", () => {
    render(
      <DeckSlot skeleton={<p>placeholder cards</p>}>
        <p>real cards</p>
      </DeckSlot>,
    );
    expect(screen.getByText("real cards")).toBeTruthy();
    const wrapper = screen.getByText("placeholder cards").closest("div");
    expect(wrapper?.getAttribute("aria-hidden")).toBe("true");
    expect(wrapper?.hasAttribute("inert")).toBe(true);
  });

  it("renders nothing visible when neither placeholder nor deck is present", () => {
    const { container } = render(<DeckSlot skeleton={null}>{null}</DeckSlot>);
    expect(container.textContent).toBe("");
  });
});
