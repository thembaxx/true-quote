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
    test(path + " fits a narrow viewport at double text size", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 844 });
      await page.emulateMedia({ contrast: "more", reducedMotion: "reduce" });
      await page.goto(path);
      await page.locator("h1").first().waitFor();
      await page.addStyleTag({ content: "html {font-size: 200% !important}" });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
    });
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
