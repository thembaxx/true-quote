import { expect } from "e2e";
import { describe, test } from "@e2e-dev/web";
import { readFileSync } from "node:fs";

describe("Minimal UI", () => {
  // e2e freezes CSS animation, not JavaScript motion libraries. Exercise the
  // same reduced-motion preference supported by the UI before opening a page.
  test.beforeEach(async ({ app, browser }) => {
    await browser.emulateMedia({ reducedMotion: "reduce" });
    await app.open("/help");
    // Warm both the regular and variable faces before measuring text and controls.
    await browser.evaluate(async () => {
      await Promise.all([
        document.fonts.load('400 16px "Geist Smart"'),
        document.fonts.load('600 16px "Geist Smart"'),
      ]);
      return null;
    });
  });

  test(
    "the entry is concise, examples fill the composer, and narrow screens do not overflow",
    { tags: ["desk", "visual"] },
    async ({ app, browser, screen }) => {
      await app.open("/app");
      await expect(screen.getByRole("heading", "Compare costs and see the catch")).toBeVisible();
      await expect(
        screen.getByRole("group", "Example comparisons").getByRole("button"),
      ).toHaveCount(4);
      await expect(screen).toHaveScreenshot("entry-desktop.png");
      expect(
        await browser.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBe(0);
      await screen.getByRole("button", "Medical aid").click();
      await expect(screen.getByLabel("What are you comparing?")).toHaveValue(
        "Compare medical aid for my household",
      );
      await browser.setViewport({ width: 320, height: 800 });
      await expect(screen.getByRole("button", "Send and compare")).toBeVisible();
      expect(
        await browser.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBe(0);
      await expect(screen).toHaveScreenshot("entry-mobile.png");
    },
  );

  test(
    "settings tabs stay in the URL across a reload",
    { tags: ["desk"] },
    async ({ app, browser, screen }) => {
      await app.open("/app");
      await screen.getByRole("button", "Open settings and history").click();
      await screen.getByRole("button", "Settings").click();
      await expect(screen.getByRole("heading", "Settings")).toBeVisible();
      await screen.getByRole("radio", "Display").click();
      await expect(browser).toHaveURL(/settingsTab=display/);
      await expect(screen.getByRole("switch", "Larger text")).toBeVisible();
      await browser.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.playState === "running" &&
                animation.effect?.getTiming().iterations !== Infinity,
            )
            .map((animation) => animation.finished.catch(() => undefined)),
        );
        return null;
      });
      await expect(screen).toHaveScreenshot("settings-desktop.png");
      await screen.getByRole("button", "Close", { exact: true }).click();
      await browser.reload();
      await screen.getByRole("button", "Open settings and history").click();
      await screen.getByRole("button", "Settings").click();
      await expect(screen.getByRole("radio", "Display")).toHaveAttribute("aria-checked", "true");
      await expect(screen.getByRole("switch", "Larger text")).toBeVisible();
    },
  );

  test(
    "saved filters are shareable and a pinned comparison fits desktop and mobile",
    { tags: ["desk", "visual"] },
    async ({ app, browser, screen }) => {
      const fixture = JSON.parse(
        readFileSync(new URL("./fixtures/medical-transcript.json", import.meta.url), "utf8"),
      ) as { chatId: string; messages: unknown };
      await app.open("/app");
      await browser.evaluate((seedJson) => {
        const seed = JSON.parse(seedJson);
        sessionStorage.setItem("truequote.tabOnly", "0");
        const secondTurn = structuredClone(seed.messages[1]);
        secondTurn.id = "c1";
        seed.messages.push(secondTurn);
        sessionStorage.setItem("truequote.chat", seed.chatId);
        sessionStorage.setItem(
          "truequote.branches",
          JSON.stringify([{ id: seed.chatId, name: "Original", origins: {} }]),
        );
        sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
        sessionStorage.setItem(
          "truequote.canvas.e2e-fixture-chat",
          JSON.stringify([JSON.stringify(["c1", "bonitas-bonstart-plus"])]),
        );
        const archiveEntries = [
          ["truequote.branches", sessionStorage.getItem("truequote.branches")],
          [
            `truequote.messages.${seed.chatId}`,
            sessionStorage.getItem(`truequote.messages.${seed.chatId}`),
          ],
          ["truequote.profile", "{}"],
        ];
        localStorage.setItem(
          `truequote.library.${seed.chatId}`,
          JSON.stringify({
            version: 1,
            root: seed.chatId,
            active: seed.chatId,
            name: "Medical aid comparison",
            count: 1,
            at: 1,
            pinned: true,
            entries: archiveEntries,
          }),
        );
        return null;
      }, JSON.stringify(fixture));
      await app.open("/app");
      await screen.getByRole("button", "More").last().click();
      await screen.getByRole("button", /Open comparison canvas/).click();
      await screen.getByLabel("Comparison").click();
      await screen.getByRole("option", /^2, Bonitas/).click();
      await expect(browser).toHaveURL(/canvasComparison=c1/);
      await screen.getByRole("radio", "Pin offers").click();
      await expect(browser).toHaveURL(/canvasTab=Pin.offers/);
      const pin = screen.getByRole("checkbox", /BonStart Plus/);
      await expect(pin).toBeChecked();
      await expect(screen).toHaveScreenshot("comparison-desktop.png");
      await browser.setViewport({ width: 320, height: 800 });
      // Keep the sticky page header behind the scrim at a stable position.
      await browser.evaluate(() => {
        window.scrollTo({ top: 0, behavior: "instant" });
        return null;
      });
      expect(
        await browser.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBe(0);
      await expect(screen).toHaveScreenshot("comparison-mobile.png");

      await app.open("/app");
      await screen.getByRole("button", "Open settings and history").click();
      await screen.getByRole("button", "Comparison history").click();
      await screen.getByLabel("Search saved comparisons").fill("medical");
      await expect(browser).toHaveURL(/savedSearch=medical/);
      await screen.getByLabel("Product").click();
      await screen.getByRole("option", "Medical aid").click();
      await expect(browser).toHaveURL(/product=medical/);
      await expect(screen.getByText("Medical aid comparison").first()).toBeVisible();
      await browser.reload();
      await screen.getByRole("button", "Open settings and history").click();
      await screen.getByRole("button", "Comparison history").click();
      await expect(screen.getByLabel("Search saved comparisons")).toHaveValue("medical");
    },
  );

  test("onboarding and privacy remain readable", { tags: ["visual"] }, async ({ app, screen }) => {
    await app.open("/app");
    await screen.getByRole("button", "Open settings and history").click();
    await screen.getByRole("button", "Set comparison defaults").click();
    await expect(screen.getByRole("heading", "What would you like to compare?")).toBeVisible();
    await expect(screen.getByRole("complementary", "Your brief")).toHaveCount(0);
    await expect(screen).toHaveScreenshot("onboarding.png");
    await screen.getByRole("button", "Close setup").click();
    await app.open("/privacy");
    await expect(screen.getByRole("heading", /Privacy/)).toBeVisible();
    await expect(screen).toHaveScreenshot("privacy.png");
  });
});
