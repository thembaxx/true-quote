import { test, expect } from "@playwright/test";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";
test("explores verified offers and projects switching locally", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/generate-ui", (route) => {
    calls++;
    return route.abort();
  });
  await page.goto("/");
  await openReady(page);
  await page.evaluate(({ chatId, messages }) => {
    sessionStorage.setItem("truequote.chat", chatId);
    sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
  }, fixture);
  await page.reload();
  await openReady(page);
  const composer = page.getByLabel("Ask a follow-up");
  await page.getByRole("button", { name: "Open settings and history" }).click();
  await page.getByText("Conversation tools", { exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search this conversation" });
  await search.fill("zzzznosuchanswer");
  await expect(page.getByText("No matching turns")).toBeVisible();
  await search.fill("adults");
  await expect(page.getByText(/1 matching turns?/)).toBeVisible();
  // WebKit can consume Escape inside a search input without closing the dialog.
  const menu = page.getByRole("dialog", { name: "Desk menu" });
  await menu.getByRole("button", { name: "Done", exact: true }).click();
  await menu.waitFor({ state: "hidden" });
  await composer.fill("/decide");
  await page
    .getByRole("listbox", { name: "Follow-up tools" })
    .getByRole("option", { name: /Help me decide/ })
    .click();
  await expect(composer).toHaveValue("Help me decide");
  await composer.fill("@");
  await expect(
    page.getByRole("listbox", { name: "Follow-up tools" }).getByRole("option").first(),
  ).toContainText("#1");
  await composer.press("Escape");
  await page.getByText("More comparison tools", { exact: true }).click();
  await page
    .getByRole("button", { name: /Open comparison canvas/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Quick answer", exact: true }).click();
  await page.getByRole("button", { name: "Deep dive", exact: true }).click();
  await page.getByText(/Is switching worth/).click();
  await page.getByLabel("Current monthly payment (R)").fill("1");
  await page.getByLabel("Total switching costs (R)").fill("0");
  await expect(page.getByText("No monthly saving at these prices.")).toBeVisible();
  await page.getByRole("button", { name: "Pin offers", exact: true }).click();
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(page.getByLabel("Current monthly payment (R)")).toHaveValue("1");
  await page.getByText(/Scenario Studio ·/).click();
  const studio = page.getByRole("region", { name: "Decision explorer" });
  await studio.getByLabel("Monthly budget (R)", { exact: true }).fill("2000");
  await studio.getByLabel("Scenario name").fill("Baseline");
  await studio.getByRole("button", { name: "Save scenario", exact: true }).click();
  await studio.getByRole("button", { name: "Duplicate", exact: true }).click();
  await studio.getByLabel("Other monthly costs (R)").fill("250");
  await expect(studio.getByText(/Preview leaves/).first()).toContainText("250");
  await studio.getByRole("button", { name: "Remove", exact: true }).click();
  await studio.getByRole("button", { name: "Undo scenario change" }).click();
  await expect(studio.getByText("Baseline", { exact: true })).toBeVisible();
  await page.reload();
  await openReady(page);
  await page.getByText("More comparison tools", { exact: true }).click();
  await page
    .getByRole("button", { name: /Open comparison canvas/ })
    .first()
    .click();
  await expect(page.getByText(/Scenario Studio · 1 saved/)).toBeVisible();
  expect(calls).toBe(0);
});

test("review two quotes without sending a prompt", async ({ page }) => {
  await page.route("**/api/generate-ui", (route) => route.abort());
  await page.goto("/");
  await openReady(page);
  await page.getByLabel("Review a quote on this device").click();
  const dialog = page.getByRole("dialog", { name: "Review an existing quote" });
  await dialog.getByLabel("Existing quote").setInputFiles(
    ["123", "456"].map((n) => ({
      name: n + ".txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Monthly premium: R" + n),
    })),
  );
  await dialog.getByText(/Show source passage/).click();
  await expect(dialog.locator("mark")).toHaveText("Monthly premium: R123");
  const apply = dialog.getByRole("button", { name: "Use as current payment" });
  await apply.click();
  await dialog.getByRole("button", { name: /2 · 456/ }).click();
  await apply.click();
  await expect(dialog.getByText(/Difference ·/)).toContainText("333");
  await dialog.getByLabel("Remove 123.txt").click();
  await expect(dialog.getByText(/Difference ·/)).toHaveCount(0);
});
