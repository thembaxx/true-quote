import { expect, test } from "@playwright/test";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";

test.describe("mobile desk", () => {
  for (const width of [390, 320, 360, 430, 1280]) {
    test(`fills an editable starter at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/app");
      await openReady(page);
      await page.getByRole("button", { name: "Car cover", exact: true }).click();

      await expect(page.getByRole("textbox", { name: "What are you comparing?" })).toHaveValue(
        "Compare car cover",
      );
      await expect(
        page.getByRole("heading", { name: "Compare costs and see the catch" }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    });
  }

  test("returns keyboard focus to the menu opener after dismissal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/app");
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

  test("opens sources for the finished reply at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/generate-ui/resume**", (route) => route.fulfill({ status: 204 }));
    await page.goto("/app");
    await page.evaluate(({ chatId, messages }) => {
      sessionStorage.setItem("truequote.chat", chatId);
      sessionStorage.setItem(`truequote.messages.${chatId}`, JSON.stringify(messages));
    }, fixture);
    await page.reload();
    await openReady(page);
    await page.getByText("How this was priced", { exact: true }).click();
    await page.getByRole("button", { name: /^Sources/ }).click();

    const sheet = page.getByRole("dialog", { name: "Sources and checks" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText(/Bonitas rate card/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });
});
