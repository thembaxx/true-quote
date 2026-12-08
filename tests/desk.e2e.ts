import { test } from "@e2e-dev/web";
import { expect } from "e2e";

// No agent steps here: exact locators and assertions only, so the suite needs no model
// key and gives the same result on every run.

test("the desk renders its empty state", async ({ app, screen }) => {
  await app.open("/");

  await expect(screen.getByRole("heading", "What are we comparing?")).toBeVisible();
  await expect(screen.getByLabel("Describe what you need to compare")).toBeVisible();
  await expect(screen.getByRole("group", "Example comparisons")).toBeVisible();
  await expect(screen.getByRole("button", "Send request")).toBeDisabled();
});

test("typing an intent enables sending", async ({ app, screen }) => {
  await app.open("/");

  await screen
    .getByLabel("Describe what you need to compare")
    .fill("Compare medical aid for my family.");

  await expect(screen.getByRole("button", "Send request")).toBeEnabled();
});

test("help accordion expands answers in place", async ({ app, screen }) => {
  await app.open("/help");

  const prices = screen.getByRole("button", /Where do the prices come from/);
  await expect(prices).toHaveAttribute("aria-expanded", "false");

  await prices.click();
  await expect(prices).toHaveAttribute("aria-expanded", "true");
  await expect(screen.getByText(/Every rand on a card traces/)).toBeVisible();
});

test("privacy contents links jump to their sections", async ({ app, screen, browser }) => {
  await app.open("/privacy");

  await screen.getByRole("link", /Your rights/).click();
  await expect(browser).toHaveURL(/#your-rights$/);
  await expect(screen.getByRole("heading", "Your rights")).toBeVisible();
});

test("the desk renders at phone width", async ({ app, screen, browser }) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/");

  await expect(screen.getByRole("heading", "What are we comparing?")).toBeVisible();
  await expect(screen.getByLabel("Describe what you need to compare")).toBeVisible();
});

test("/quote redirects to the desk", async ({ app, browser }) => {
  await app.open("/quote");

  await expect(browser).toHaveURL("/");
  await expect(browser).toHaveTitle(/True Quote|ClearCompare/i);
});
