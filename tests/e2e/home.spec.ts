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

  test("the landing question stays in the tab until the reader sends it", async ({ page }) => {
    let requests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/generate-ui") && request.method() === "POST") requests++;
    });
    await page.goto("/");
    await page.waitForFunction(
      () => performance.getEntriesByName("quotedesk.landing.editable").length > 0,
    );
    const question = "Compare hospital plans for two adults";
    await page.getByRole("textbox", { name: "What are you comparing?" }).fill(question);
    await page.getByRole("button", { name: "Review question in QuoteDesk" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await openReady(page);
    await expect(page.getByRole("textbox", { name: "What are you comparing?" })).toHaveValue(
      question,
    );
    expect(requests).toBe(0);
  });

  test("examples show available offers, terms and rate provenance", async ({ page }) => {
    await page.goto("/");
    const preview = page.locator("#preview");
    for (const label of ["Medical aid", "Car cover", "Personal loans", "Credit cards"]) {
      await preview.getByRole("button", { name: label, exact: true }).click();
      const count = label === "Car cover" ? 0 : label === "Credit cards" ? 1 : 2;
      await expect(preview.getByRole("article")).toHaveCount(count);
      if (!count) {
        await expect(preview.getByText(/These example rates are unavailable/)).toBeVisible();
        continue;
      }
      await preview.getByRole("button", { name: /Annual premiums|Total repayment/ }).click();
      await expect(preview.getByRole("article").first()).toContainText(/R[0-9]/);
      await preview.getByRole("button", { name: "The catch", exact: true }).click();
      await preview.locator("summary").click();
      await expect(preview.getByRole("link", { name: "View source document" })).toHaveCount(count);
    }
  });

  test("old setup links keep the household details", async ({ request }) => {
    const response = await request.get("/?category=medical&adults=3&children=2");

    expect(response.url()).toMatch(/\/app\?category=medical&adults=3&children=2$/);
    expect(response.ok()).toBe(true);
  });
});
