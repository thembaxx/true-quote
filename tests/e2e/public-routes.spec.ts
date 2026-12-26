import { expect, test } from "@playwright/test";
import { openReady } from "./open-ready";

// Every server-rendered public page must have one h1 and render without CSP
// violations in the production build (the nonce policy in src/proxy.ts).
const PUBLIC_ROUTES = [
  "/",
  "/renewal",
  "/help",
  "/limits",
  "/data-usage",
  "/privacy",
  "/accessibility",
  "/partner",
] as const;

for (const route of PUBLIC_ROUTES) {
  test(`${route} renders an h1 without CSP console errors`, async ({ page }) => {
    const cspErrors: string[] = [];
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /content security policy|refused to/i.test(message.text())
      ) {
        cspErrors.push(message.text());
      }
    });

    await page.goto(route);
    if (route === "/") await openReady(page);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(cspErrors).toEqual([]);
  });
}

const ENTRY_CASES = [
  {
    label: "Medical aid",
    prompt: "Compare medical aid for my household",
    assumed: /2 adults|2 children|Gauteng/i,
  },
  { label: "Car cover", prompt: "Compare car cover", assumed: /250[\s\u00a0]000/i },
  {
    label: "Personal loan",
    prompt: "Compare a personal loan",
    assumed: /50[\s\u00a0]000|36 months/i,
  },
  { label: "Credit card", prompt: "Compare credit cards", assumed: /20[\s\u00a0]000/i },
] as const;

for (const entry of ENTRY_CASES) {
  test(`${entry.label} starts with intent only and produces an intake card`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as typeof window & { __sentGenerateUi?: string[] };
      w.__sentGenerateUi = [];
      const original = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        if (String(input).includes("/api/generate-ui") && init?.method === "POST") {
          w.__sentGenerateUi!.push(typeof init.body === "string" ? init.body : "");
        }
        return original(input, init);
      };
    });
    await page.goto("/");
    await openReady(page);

    await page.getByRole("button", { name: entry.label, exact: true }).click();
    const composer = page.getByLabel("What are you comparing?");
    await expect(composer).toHaveValue(entry.prompt);
    await expect(composer).not.toHaveValue(entry.assumed);
    await page.getByRole("button", { name: "Send and compare" }).click();

    await expect(page.locator("[data-intake-trust]").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("[data-intake-trust]").first()).toContainText(
      "Used for this comparison only",
    );
    const sent = await page.evaluate(
      () =>
        (window as unknown as { __sentGenerateUi?: string[] }).__sentGenerateUi?.join("\n") ?? "",
    );
    expect(sent).toContain(entry.prompt);
    expect(sent).not.toMatch(entry.assumed);
  });
}
