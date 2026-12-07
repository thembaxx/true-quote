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

test("/quote redirects to the desk", async ({ app, browser }) => {
  await app.open("/quote");

  await expect(browser).toHaveURL("/");
  await expect(browser).toHaveTitle(/True Quote|ClearCompare/i);
});
