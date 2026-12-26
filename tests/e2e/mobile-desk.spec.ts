import { expect, test } from "@playwright/test";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";

test.describe("mobile desk", () => {
  for (const width of [390, 320, 360, 430, 1280]) {
    test(`fills an editable starter at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      await openReady(page);
      await page.getByRole("button", { name: "Car cover", exact: true }).click();

      await expect(page.getByRole("textbox", { name: "What are you comparing?" })).toHaveValue(
        "Compare car cover",
      );
      await expect(
        page.getByRole("heading", { name: "What do you want to compare?" }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    });
  }

  test("returns keyboard focus to the menu opener after dismissal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await openReady(page);
    const opener = page.getByRole("button", { name: "Open settings and history" });
    await opener.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "Desk menu" });
    await sheet.waitFor();
    await page.keyboard.press("Escape");

    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("the collapsed medical answer fits two screens with catch and price visible", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/generate-ui/resume**", (route) => route.fulfill({ status: 204 }));
    await page.goto("/");
    await page.evaluate(({ chatId, messages }) => {
      sessionStorage.setItem("truequote.chat", chatId);
      sessionStorage.setItem(`truequote.messages.${chatId}`, JSON.stringify(messages));
    }, fixture);
    await page.reload();
    await openReady(page);

    const answer = page
      .locator("article")
      .filter({ has: page.getByRole("button", { name: "Compare 5 plans" }) });
    await expect(answer).toBeVisible();
    await expect(page.getByRole("button", { name: "Estimate a year of costs" })).toBeVisible();
    const metrics = await answer.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const inFirstScreen = (node: Element | null) => {
        if (!node) return false;
        const box = node.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= window.innerHeight;
      };
      return {
        height: Math.round(rect.height),
        priceVisible: inFirstScreen(el.querySelector("[data-inline-figure]")),
        catchVisible: inFirstScreen(el.querySelector("[data-catch-block]")),
        text: el.textContent ?? "",
      };
    });
    expect(metrics.height).toBeLessThanOrEqual(2 * 844);
    expect(metrics.priceVisible).toBe(true);
    expect(metrics.catchVisible).toBe(true);
    expect(metrics.text).toMatch(/Lowest of 5 plans\. The highest is/);
  });

  test("opens sources for the finished reply at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/generate-ui/resume**", (route) => route.fulfill({ status: 204 }));
    await page.goto("/");
    await page.evaluate(({ chatId, messages }) => {
      sessionStorage.setItem("truequote.chat", chatId);
      sessionStorage.setItem(`truequote.messages.${chatId}`, JSON.stringify(messages));
    }, fixture);
    await page.reload();
    await openReady(page);
    await page.getByRole("button", { name: "How this was priced", exact: true }).click();
    await page.getByRole("button", { name: /^Sources/ }).click();

    const sheet = page.getByRole("dialog", { name: "Sources and checks" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText(/Bonitas rate card/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });
});
