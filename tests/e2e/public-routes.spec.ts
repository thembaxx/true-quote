import { expect, test } from "@playwright/test";

test.describe("Public pages", () => {
  test("the initial help answer is readable before hydration", async ({ browser, baseURL }) => {
    const page = await browser.newPage({
      baseURL,
      javaScriptEnabled: false,
      viewport: { width: 320, height: 640 },
    });
    try {
      await page.goto("/help");
      const answer = page.getByRole("region", { name: "Where do the prices come from?" });
      await expect(answer).toHaveCSS("opacity", "1");
      await expect(answer).toContainText("published scheme rate cards");
    } finally {
      await page.close();
    }
  });

  for (const path of ["/help", "/limits", "/renewal"]) {
    test(path + " offers full-size related links", async ({ page }) => {
      await page.goto(path);
      const links = page.getByRole("navigation", { name: "Related pages" }).getByRole("link");
      await expect(links).toHaveCount(path === "/help" ? 3 : 2);
      for (const link of await links.all()) {
        const rect = await link.boundingBox();
        expect(rect?.height).toBeGreaterThanOrEqual(44);
        expect(rect?.width).toBeGreaterThanOrEqual(44);
      }
    });
  }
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
