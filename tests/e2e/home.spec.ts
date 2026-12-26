import { expect, test } from "@playwright/test";
import { openReady } from "./open-ready";

test.describe("QuoteDesk homepage", () => {
  test("opens the comparison desk", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Start comparing" }).click();
    await openReady(page);

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("textbox", { name: "What are you comparing?" })).toBeVisible();
  });

  test("the selected preview fills an editable question", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Car cover" }).click();
    await page.getByRole("link", { name: "Compare car cover" }).click();
    await page.waitForURL(/\/app(?:\?|$)/);

    await expect(page.getByRole("textbox", { name: "What are you comparing?" })).toHaveValue(
      "Compare car insurance for me",
    );
  });

  test("old setup links keep the household details", async ({ request }) => {
    const response = await request.get("/?category=medical&adults=3&children=2");

    expect(response.url()).toMatch(/\/app\?category=medical&adults=3&children=2$/);
    expect(response.ok()).toBe(true);
  });
});
