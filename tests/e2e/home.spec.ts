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
    await page.getByRole("link", { name: "Check my car insurance quote" }).click();
    await page.waitForURL(/\/app(?:\?|$)/);

    await expect(page.getByRole("textbox", { name: "What are you comparing?" })).toHaveValue(
      "Check my car insurance quote",
    );
  });

  test("checks a written quote and keeps the selected period after mobile review", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/app?q=Check%20my%20car%20insurance%20quote");
    await openReady(page);
    await page.getByRole("button", { name: "Send and compare" }).click();
    const form = page.getByRole("region", { name: "Check my insurance quotes" });
    const value = form.getByRole("textbox", { name: "Insured value (R)" });
    await value.fill("-2");
    await value.blur();
    await expect(value).toHaveAccessibleDescription(/Enter.*R0.01/);
    await value.fill("100 000");
    await form
      .getByRole("combobox", { name: "Premium frequency" })
      .selectOption({ label: "Annual" });
    await form.getByRole("textbox", { name: "Premium including fees (R)" }).fill("1300,01");
    await form.getByRole("textbox", { name: "Full excess for this claim (R)" }).fill("500");
    await form.getByRole("button", { name: "Check my figures" }).click();
    const claim = form.getByRole("radio", { name: "1 claim" });
    await claim.click();
    const open = form.getByRole("button", { name: /View breakdown/ });
    await open.click();
    const dialog = page.getByRole("dialog", { name: "Car quote A breakdown" });
    await expect(dialog.getByText("R1 300.01", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(open).toBeFocused();
    await expect(claim).toBeChecked();
    await expect(form.getByText("R1 800.01", { exact: true })).toBeVisible();
    await expect(form.getByText("R108.33", { exact: true })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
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
        await expect(preview.getByText(/We don’t have published car premiums/)).toBeVisible();
        await expect(preview.getByRole("group", { name: "Example cost view" })).toHaveCount(0);
        await expect(preview.locator("details")).toHaveCount(0);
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
