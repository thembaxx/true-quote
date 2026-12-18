import { test, expect } from "@playwright/test";
import fixture from "../fixtures/medical-transcript.json";

test.describe("Verified decisions", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(({ chatId, messages }) => {
      sessionStorage.setItem("truequote.chat", chatId);
      sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
    }, fixture);
    await page.reload();
    await page.getByText("Inputs used", { exact: true }).click();
    await page.getByRole("button", { name: "Edit 2 adults" }).waitFor();
  });
  test("an edit can be cancelled without repricing, then submitted once", async ({
    page,
    browserName,
  }) => {
    // Playwright WebKit does not hand the AI SDK transport's POST to
    // page.route (a plain fetch to the same URL is intercepted), so the
    // request cannot be observed or stubbed there. The edit/cancel/resubmit
    // logic is engine-independent; Chromium and Firefox cover it.
    test.skip(browserName === "webkit", "WebKit does not intercept the transport request");
    const calls: string[] = [];
    await page.route("**/api/generate-ui", async (route) => {
      calls.push(route.request().postData() ?? "");
      await route.fulfill({ status: 503, body: "Unavailable" });
    });
    const edit = page.getByRole("button", { name: "Edit 2 adults" });
    await edit.click();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(edit).toBeFocused();
    expect(calls).toHaveLength(0);
    await edit.click();
    await page
      .getByRole("group", { name: "Edit comparison details" })
      .getByRole("textbox")
      .fill("3");
    await page.getByRole("button", { name: "Compare again" }).click();
    await expect.poll(() => calls.length).toBe(1);
    expect(JSON.parse(calls[0]).messages.at(-1).parts[0].text).toContain("adults: 3");
  });
  test("the preferred offer is visible before opening the decision journal", async ({ page }) => {
    await page.getByText("More comparison tools", { exact: true }).click();
    await page.getByText("Review decision", { exact: true }).click();
    await expect(page.getByRole("button", { name: "Preferred offer" })).toBeVisible();
  });
  test("a preferred offer survives reload after saving the decision", async ({ page }) => {
    await page.getByText("More comparison tools", { exact: true }).click();
    await page.getByText("Review decision", { exact: true }).click();
    await page.getByRole("button", { name: "Preferred offer" }).click();
    await page.getByRole("listbox", { name: "Preferred offer" }).getByRole("option").nth(1).click();
    await page.getByRole("button", { name: "Save decision" }).click();
    await page.getByText("Decision saved on this device.").waitFor();
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: /Continue saved comparison/ }).click();
    await page.getByText("More comparison tools", { exact: true }).click();
    await page.getByText("Review decision", { exact: true }).click();
    await expect(page.getByRole("button", { name: "Preferred offer" })).not.toHaveText(
      "Still deciding",
    );
  });
  test("a private decision survives reload and is excluded from the report", async ({ page }) => {
    await page.getByText("More comparison tools", { exact: true }).click();
    await page.getByText("Review decision", { exact: true }).click();
    const note = page.getByText(/^Private note ·/).first();
    await note.click();
    await page
      .getByLabel(/^Note for/)
      .first()
      .fill("Personal reminder");
    await page.getByRole("button", { name: "Save decision" }).click();
    await page.getByText("Decision saved on this device.").waitFor();
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: /Continue saved comparison/ }).click();
    await page.getByText("More comparison tools", { exact: true }).click();
    await page.getByText("Review decision", { exact: true }).click();
    await note.click();
    await expect(page.getByLabel(/^Note for/).first()).toHaveValue("Personal reminder");
    await page.getByRole("button", { name: "Preview report" }).click();
    const report = await page.getByLabel("Report preview").inputValue();
    expect(report).toContain("What to watch for");
    expect(report).not.toMatch(/Personal reminder|2 adults|2 children|childAges/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
  test("mixed follow-up keeps network uncertainty visible and does not reprice", async ({
    page,
  }) => {
    let requests = 0;
    await page.route("**/api/generate-ui", (route) => {
      requests++;
      return route.abort();
    });
    await page.getByRole("button", { name: "Compare all 5 options" }).click();
    await page
      .getByRole("button", { name: /View details for Bonitas BonStart Plus/ })
      .first()
      .click();
    await page.getByRole("button", { name: "Ask about this catch" }).click();
    await page.getByLabel("Ask a follow-up").fill("Why this fee, and is my hospital covered?");
    await page.getByRole("button", { name: "Send and compare" }).click();
    await expect(page.getByText("Compare catches across options")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy provider question" })).toBeVisible();
    expect(requests).toBe(0);
  });
  test("saved GP scenarios compare like for like and support undo", async ({ page }) => {
    await page.getByText("More comparison tools", { exact: true }).click();
    await page.getByText("Can GP visits change which plan costs less?").click();
    for (const n of ["1", "8"]) {
      await page.getByLabel("Exact visits per year").fill(n);
      await page.getByLabel("Scenario name").fill("Test " + n);
      await page.getByRole("button", { name: "Keep scenario" }).click();
    }
    await page.getByText("Compare saved scenarios").click();
    await expect(page.getByText(/1 → 8 visits/)).toBeVisible();
    await page.getByRole("button", { name: "Remove", exact: true }).first().click();
    await page.getByRole("button", { name: /Undo removal/ }).click();
    await expect(page.getByLabel("Rename scenario 1")).toHaveValue("Test 1");
  });
});
