// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FaqPanel } from "@/components/ui/FaqPanel";

const items = [
  { value: "prices", question: "Where do prices come from?", answer: "Rate cards." },
  { value: "account", question: "Do I need an account?", answer: "No account needed." },
  { value: "contact", question: "Will a provider contact me?", answer: "Only with consent." },
];

afterEach(() => cleanup());

describe("FaqPanel", () => {
  it("opens the first answer by default and closes it on a second click", async () => {
    const onValueChange = vi.fn();
    render(<FaqPanel items={items} onValueChange={onValueChange} />);

    const prices = screen.getByRole("button", { name: "Where do prices come from?" });
    expect(prices.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Rate cards.")).toBeTruthy();
    expect(screen.queryByText("No account needed.")).toBeNull();

    fireEvent.click(prices);
    expect(prices.getAttribute("aria-expanded")).toBe("false");
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    await waitFor(() => expect(screen.queryByText("Rate cards.")).toBeNull());
  });

  it("moves the open panel to another question", () => {
    const onValueChange = vi.fn();
    render(<FaqPanel items={items} defaultValue="prices" onValueChange={onValueChange} />);

    const account = screen.getByRole("button", { name: "Do I need an account?" });
    fireEvent.click(account);

    expect(account.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("No account needed.")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Where do prices come from?" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(onValueChange).toHaveBeenLastCalledWith("account");
  });

  it("can start with every answer closed", () => {
    render(<FaqPanel items={items} defaultValue={null} />);

    for (const item of items) {
      expect(
        screen.getByRole("button", { name: item.question }).getAttribute("aria-expanded"),
      ).toBe("false");
    }
  });

  it("moves focus between questions with arrows, Home and End", () => {
    render(<FaqPanel items={items} defaultValue="prices" />);

    const prices = screen.getByRole("button", { name: "Where do prices come from?" });
    const account = screen.getByRole("button", { name: "Do I need an account?" });
    const contact = screen.getByRole("button", { name: "Will a provider contact me?" });

    prices.focus();
    fireEvent.keyDown(prices, { key: "ArrowDown" });
    expect(document.activeElement).toBe(account);
    fireEvent.keyDown(account, { key: "End" });
    expect(document.activeElement).toBe(contact);
    fireEvent.keyDown(contact, { key: "ArrowDown" });
    expect(document.activeElement).toBe(prices);
    fireEvent.keyDown(prices, { key: "ArrowUp" });
    expect(document.activeElement).toBe(contact);
    fireEvent.keyDown(contact, { key: "Home" });
    expect(document.activeElement).toBe(prices);
  });
});
