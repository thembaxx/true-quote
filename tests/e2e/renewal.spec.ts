import { expect, test, type Page } from "@playwright/test";

async function pick(page: Page, label: string, downSteps: number) {
  await page.getByRole("button", { name: label, exact: true }).click();
  const list = page.getByRole("listbox", { name: label });
  await expect(list).toBeVisible();
  await expect(list.getByRole("option").first()).toBeFocused();
  for (let index = 0; index < downSteps; index += 1) {
    await page.keyboard.press("ArrowDown");
  }
  await page.keyboard.press("Enter");
  await expect(list).toBeHidden();
}

// The page is server-rendered; the `from` source is only read on the client,
// so its attribute appearing proves hydration attached the handlers. Typing
// or tapping before that lands on the server HTML and is lost.
async function openRenewal(page: Page, source: "desk" | "letter" | "pack") {
  await page.goto(`/renewal?from=${source}`);
  // WebKit hydrates slowly on a loaded runner; the 10 s default occasionally
  // missed it, so the gate waits longer than the action timeout.
  await expect(page.locator(".renewal-check")).toHaveAttribute("data-renewal-source", source, {
    timeout: 30_000,
  });
}

async function priceBonitas(page: Page, premium = "4000") {
  await pick(page, "Your current medical plan", 0);
  await pick(page, "Adults on the policy", 1);
  await pick(page, "Child dependants", 1);
  await page.getByLabel("Current monthly payment (R)").fill(premium);
  await page.getByRole("button", { name: "Check my renewal" }).click();
}

test.describe("renewal check", () => {
  test.describe("touch picker", () => {
    test.use({ hasTouch: true, viewport: { width: 360, height: 780 } });

    test("a tapped plan is applied from the mobile sheet", async ({ page }) => {
      await openRenewal(page, "desk");
      const name = "Your current medical plan";
      const trigger = page.getByRole("button", { name });
      const dialog = page.getByRole("dialog", { name });
      const plan = "Medihelp MedMove";

      await trigger.tap();
      await dialog.getByRole("option", { name: plan }).tap();

      await expect(dialog).toBeHidden();
      await expect(trigger).toHaveText(plan);
      await expect(trigger).toBeFocused();
    });
  });

  test("shows the catch before the 2027 figure and the premium breakdown", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRenewal(page, "desk");
    await expect(
      page.getByRole("heading", { name: "Check your medical aid renewal" }),
    ).toBeVisible();
    await priceBonitas(page);

    const heading = page.getByRole("heading", { name: "Bonitas BonStart Plus in 2027" });
    await expect(heading).toBeVisible();
    const result = page.locator('section[aria-live="polite"]');
    const text = await result.innerText();
    const catchIndex = text.search(/the catch/i);
    const priceIndex = text.search(/R5[\s\u00a0\u202f]236/);
    expect(catchIndex).toBeGreaterThanOrEqual(0);
    expect(priceIndex).toBeGreaterThan(catchIndex);
    await expect(result.getByText("How this premium is built", { exact: true })).toBeVisible();
    await expect(result.getByText(/Late-joiner penalty not included/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Open the scheme table/ })).toHaveAttribute(
      "href",
      /bonitas\.co\.za/,
    );
  });

  test("matches a pasted renewal letter only after confirmation", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRenewal(page, "letter");
    await page.getByRole("button", { name: "Start from your renewal letter or card" }).click();
    await page
      .getByLabel("Renewal letter or card text")
      .fill(
        "Bonitas BonStart Plus\nTotal monthly contribution: R5 236,00\nRenewal date: 1 January 2027",
      );
    await page.getByRole("button", { name: "Match pasted text" }).click();

    const confirm = page.getByRole("region", { name: "Confirm letter details" });
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText("Bonitas BonStart Plus");
    await expect(confirm).toContainText(/R5[\s\u00a0\u202f]236/);
    await page.getByRole("button", { name: "Use these details" }).click();
    await page.getByRole("button", { name: "Check my renewal" }).click();

    await expect(
      page.getByRole("heading", { name: "Bonitas BonStart Plus in 2027" }),
    ).toBeVisible();
  });

  test("offers a copyable switch pack with a privacy-safe landing link", async ({ page }) => {
    // Clipboard permission names differ per engine (grantPermissions rejects
    // clipboard-read in Firefox and clipboard-write in WebKit), so capture
    // writeText in the page and read it back the same way the product does.
    await page.addInitScript(() => {
      const writes: string[] = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            writes.push(text);
          },
          readText: async () => writes.at(-1) ?? "",
        },
      });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await openRenewal(page, "pack");
    await priceBonitas(page);

    await page.getByText("Ask the scheme", { exact: true }).click();
    await page.getByRole("button", { name: "Copy questions checklist" }).click();
    await expect(page.getByRole("button", { name: "Questions copied" })).toBeVisible();
    const checklist = await page.evaluate(() => navigator.clipboard.readText());
    expect(checklist.replace(/\r\n/g, "\n")).toMatch(/^Ask the scheme:\n1\. /);

    await page.getByRole("button", { name: "Copy switch pack" }).click();
    await expect(page.getByRole("button", { name: "Copied", exact: true })).toBeVisible();
    const pack = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
    expect(pack.split("\n")[1]).toContain("The catch:");
    expect(pack).toContain("/renewal?from=pack");
    expect(pack).not.toMatch(/phone|whatsapp|id:|quote #/i);
    await page.getByRole("button", { name: "Preview switch pack" }).click();
    await expect(page.getByLabel("Switch pack text")).toContainText("/renewal?from=pack");
  });

  test("fits a 320px phone without horizontal overflow or small tap targets", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openRenewal(page, "desk");
    await expect(
      page.getByRole("heading", { name: "Check your medical aid renewal" }),
    ).toBeVisible();
    const metrics = await page.evaluate(() => {
      const smallTargets: string[] = [];
      for (const node of document.querySelectorAll("button, input, textarea")) {
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const style = getComputedStyle(node);
        if (style.visibility === "hidden" || style.display === "none") continue;
        const label =
          node.getAttribute("aria-label") ??
          (node.textContent ?? "").trim().slice(0, 40) ??
          node.tagName.toLowerCase();
        if (rect.height < 44 || rect.width < 44) {
          smallTargets.push(`${label}: ${Math.round(rect.width)}x${Math.round(rect.height)}`);
        }
      }
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        smallTargets,
      };
    });
    expect(metrics.overflow).toBeLessThanOrEqual(1);
    expect(metrics.smallTargets).toEqual([]);
  });

  test("leads the entry desk with the renewal check in December", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-24T10:00:00Z"));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/app");
    const entry = page.locator("[data-renewal-entry]");
    await expect(entry).toBeVisible();
    await expect(
      entry.getByRole("link", { name: "Check your medical aid renewal" }),
    ).toHaveAttribute("href", "/renewal?from=desk");
    await expect(
      page.getByRole("heading", { name: "Compare costs and see the catch" }),
    ).toBeVisible();
  });
});
