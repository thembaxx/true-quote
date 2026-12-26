import { expect, test } from "@playwright/test";

test.describe("Public pages", () => {
  for (const path of [
    "/",
    "/app",
    "/quote",
    "/renewal",
    "/partner",
    "/limits",
    "/help",
    "/accessibility",
    "/privacy",
    "/data-usage",
  ]) {
    test(path + " renders under the page security policy", async ({ page }) => {
      const violations: string[] = [];
      page.on("console", (message) => {
        if (
          message.type() === "error" &&
          /content[- ]security[- ]policy|\bCSP\b/i.test(message.text())
        ) {
          violations.push(message.text());
        }
      });
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      expect(violations).toEqual([]);
    });
  }
});
