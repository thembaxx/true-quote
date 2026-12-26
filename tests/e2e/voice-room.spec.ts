import { test, expect } from "@playwright/test";
import { openReady } from "./open-ready";

for (const width of [320, 390, 1280]) {
  test("reviews an editable voice draft without sending at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 320 ? 680 : 860 });
    await page.addInitScript(() => {
      class Recognition {
        onaudiostart?: () => void;
        onresult?: (e: unknown) => void;
        onend?: () => void;
        start() {
          this.onaudiostart?.();
          this.onresult?.({
            results: [Object.assign([{ transcript: "Compare car insurance" }], { isFinal: false })],
          });
        }
        stop() {
          this.onresult?.({
            results: [Object.assign([{ transcript: "Compare car insurance" }], { isFinal: true })],
          });
          this.onend?.();
        }
        abort() {}
      }
      Object.defineProperty(window, "SpeechRecognition", {
        value: Recognition,
        configurable: true,
      });
    });
    await page.goto("/app");
    await openReady(page);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.screenshot({
      path: info.outputPath("welcome.png"),
      animations: "disabled",
      scale: "css",
    });
    await page.getByRole("button", { name: "Composer options" }).click();
    const launch = page.getByRole("button", { name: "Open voice comparison" });
    await launch.click();
    const room = page.getByRole("dialog", { name: "Voice comparison" });
    await expect(room).toBeVisible();
    await room.getByRole("button", { name: "Start listening" }).click();
    await expect(room.getByText(/Hearing…/)).toBeVisible();
    await expect(room.getByLabel("Voice draft")).toHaveValue("");
    await page.screenshot({
      path: info.outputPath("room.png"),
      animations: "disabled",
      scale: "css",
    });
    await room.getByRole("button", { name: "Stop listening" }).click();
    await expect(room.getByLabel("Voice draft")).toHaveValue("Compare car insurance");
    await room.getByLabel("Voice draft").fill("Compare phone insurance");
    await room.getByRole("button", { name: "Close", exact: true }).click();
    await expect(room).toBeHidden();
    await expect(page.getByLabel("What are you comparing?")).toHaveValue("Compare phone insurance");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
