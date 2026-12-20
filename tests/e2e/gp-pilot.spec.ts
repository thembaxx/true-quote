import { test, expect } from "@playwright/test";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";

test.describe("GP pilot", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(({ chatId, messages }) => {
      sessionStorage.setItem("truequote.chat", chatId);
      const [user, assistant] = messages;
      sessionStorage.setItem(
        "truequote.messages." + chatId,
        JSON.stringify([
          {
            ...user,
            parts: [{ type: "text", text: "Can GP visits change which plan costs less?" }],
          },
          {
            ...assistant,
            parts: [
              { type: "data-view-policy", data: { adaptiveGp: true, builderOnly: false } },
              ...assistant.parts,
            ],
          },
        ]),
      );
    }, fixture);
    await page.reload();
    await openReady(page);
    await page.getByLabel("GP plan 2", { exact: true }).waitFor();
  });
  test("restores the edited pair and visit count after a reload", async ({ page }) => {
    const first = page.getByLabel("GP plan 1", { exact: true });
    const firstId = await first.inputValue();
    const second = page.getByLabel("GP plan 2", { exact: true });
    const [id] = await second.selectOption({ index: 2 });
    await page.getByRole("button", { name: "Increase gp visits a year", exact: true }).click();
    await page.reload();
    await openReady(page);

    await expect(first).toHaveValue(firstId);
    await expect(second).toHaveValue(id);
    await expect(page.getByText("Showing 5 visits · recorded 4")).toBeVisible();
  });
  test("expanded controls edit the inline preview", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.getByLabel("GP plan 2", { exact: true }).selectOption({ index: 2 });
    await page.getByText("More comparison tools", { exact: true }).click();
    await page
      .getByRole("button", { name: "Can GP visits change which plan costs less?", exact: true })
      .click();
    await page.getByLabel("Exact visits per year").fill("9");
    await page.getByLabel("Exact visits per year").press("Tab");

    await expect(page.getByText("Showing 9 visits · recorded 4")).toBeVisible();
    await expect(page.getByRole("slider", { name: /Explore annual difference/ })).toHaveValue("9");
  });
  for (const width of [320, 390, 1280]) {
    test("sends only the chosen pair and updated count at " + width + "px", async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.route("**/api/generate-ui", (route) =>
        route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body: 'data: {"type":"start","messageId":"new-test-turn"}\n\ndata: {"type":"finish"}\n\ndata: [DONE]\n\n',
        }),
      );
      const second = page.getByLabel("GP plan 2", { exact: true });
      const first = await page.getByLabel("GP plan 1", { exact: true }).inputValue();
      const [id] = await second.selectOption({ index: 2 });
      await page.getByRole("button", { name: "Increase gp visits a year", exact: true }).click();
      await page.getByText("Review full-year inputs", { exact: true }).click();
      const request = page.waitForRequest(
        (r) => r.method() === "POST" && r.url().endsWith("/api/generate-ui"),
      );
      await page.getByRole("button", { name: "Recalculate the full year", exact: true }).click();
      const payload = (await request).postDataJSON().messages.at(-1);

      expect(payload.metadata.gpRequest).toMatchObject({
        source: fixture.messages[1].id,
        ids: [first, id],
        visits: 5,
      });
      expect(payload.parts[0].text).not.toContain("childAges");
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
        .toBe(0);
    });
  }
});
