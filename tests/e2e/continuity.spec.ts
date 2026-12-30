import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { once } from "node:events";
import { jsPDF } from "jspdf";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";
// The desk lives at /app; the worker registers from the root layout with scope "/".
const DESK_PATH = "/app";
test.beforeEach(async ({ page }) => {
  await page.route("**/api/generate-ui", (r) => r.abort());
  await page.goto(DESK_PATH);
  await openReady(page);
});
test("exports redacted page images without the original text layer", async ({ page }) => {
  const pdf = new jsPDF({ compress: false });
  pdf.text("Private Fixture", 22, 24);
  pdf.text("Monthly premium: R123", 22, 58);
  pdf.addPage();
  pdf.text("Excess: R150", 18, 54);
  await page.getByLabel("Review a quote on this device").click();
  await page.getByLabel("Existing quote", { exact: true }).setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(pdf.output("arraybuffer")),
  });
  await page.getByRole("button", { name: "Redact a PDF copy" }).click();
  const region = page.getByRole("region", { name: "Redact PDF" });
  await region.getByRole("button", { name: "Apply black box" }).click();
  await region.getByRole("checkbox").check();
  const save = region.getByRole("button", { name: "Download flattened PDF" });
  await expect(save).toBeDisabled();
  await region.getByRole("button", { name: "Next" }).click();
  await region.getByRole("checkbox").check();
  const download = page.waitForEvent("download");
  await save.click();
  const file = await download;
  const data = (await readFile(await file.path())).toString("latin1");
  expect(data).not.toContain("Private Fixture");
  expect(data.match(/\/Subtype \/Image/g)).toHaveLength(2);
  expect(data.match(/\/Type \/Page\b/g)).toHaveLength(2);
});
test("keeps queued drafts private across disconnection and reload", async ({ page, context }) => {
  await context.setOffline(true);
  await page.getByLabel("What are you comparing?").fill("Private fixture draft");
  await page.getByRole("button", { name: "Queue draft for review" }).click();
  await context.setOffline(false);
  await page.reload();
  await openReady(page);
  await page.getByText(/1 queued/).click();
  await page.getByRole("button", { name: "Add to draft", exact: true }).click();
  await expect(page.getByLabel("What are you comparing?")).toHaveValue("Private fixture draft");
});
test("pins alternatives and previews household headroom", async ({ page }) => {
  await page.evaluate(({ chatId, messages }) => {
    sessionStorage.setItem("truequote.chat", chatId);
    sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
  }, fixture);
  await page.reload();
  await openReady(page);
  await page.getByText("More", { exact: true }).click();
  await page
    .getByRole("button", { name: /Open comparison canvas/ })
    .first()
    .click();
  await page.getByRole("radio", { name: "Pin offers", exact: true }).click();
  const canvas = page.locator('[aria-label="Comparison canvas"],[role="dialog"]').first();
  await canvas.getByRole("checkbox").nth(0).check();
  await canvas.getByRole("checkbox").nth(1).check();
  await page.getByRole("radio", { name: "Household", exact: true }).click();
  const planner = page.getByRole("region", { name: "Household planner" });
  await planner.getByLabel("Monthly budget (R)").fill("10000");
  await planner.getByLabel("Reserve (R)").fill("500");
  await planner.getByLabel(/I checked that/).check();
  await expect(planner.getByText(/2 monthly combinations/)).toBeVisible();
  await expect(planner.getByRole("status")).toBeVisible();
});

test("offline navigation retains a draft without caching the conversation", async ({
  page,
  context,
  browserName,
  baseURL,
}) => {
  test.skip(
    ["", "0", "false"].includes(process.env.CI?.trim().toLowerCase() ?? ""),
    "Production service worker",
  );
  // Firefox's Playwright offline mode does not reliably disconnect worker fetches.
  // Drop requests at a private loopback origin while its actual worker stays active.
  let disconnected = false;
  const origin =
    browserName === "firefox"
      ? createServer((req, res) => {
          if (disconnected) return req.socket.destroy();
          const upstream = request(
            baseURL!,
            { path: req.url, method: req.method, headers: req.headers },
            (response) => {
              res.writeHead(response.statusCode ?? 502, response.headers);
              response.pipe(res);
            },
          );
          upstream.on("error", () => res.destroy());
          req.pipe(upstream);
        })
      : null;
  try {
    if (origin) {
      await page.unroute("**/api/generate-ui");
      origin.listen(0, "127.0.0.1");
      await once(origin, "listening");
      const address = origin.address();
      if (!address || typeof address === "string") throw new Error("No test origin");
      // Same desk route as beforeEach so the worker registers on this origin with scope "/".
      await page.goto(`http://127.0.0.1:${address.port}${DESK_PATH}`);
      await openReady(page);
    }
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    disconnected = true;
    if (!origin) await context.setOffline(true);
    await page.reload();
    const draft = page.getByLabel("Your draft");
    await draft.fill("Stored offline");
    disconnected = false;
    if (!origin) await context.setOffline(false);
    await page.getByRole("button", { name: "Reopen QuoteDesk" }).click();
    await openReady(page);
    await expect(page.getByLabel("What are you comparing?")).toHaveValue("Stored offline");
  } finally {
    origin?.close();
    origin?.closeAllConnections();
  }
});

test("stores only a confirmed document and supports local deletion", async ({ page }) => {
  await page.getByLabel("Review a quote on this device").click();
  await page.getByLabel("Existing quote", { exact: true }).setInputFiles({
    name: "local.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Monthly premium: R123"),
  });
  await page.getByText("Files on this device", { exact: true }).click();
  const save = page.getByRole("button", { name: "Save original" });
  await expect(save).toBeDisabled();
  await page.getByLabel(/Keep the original local/).check();
  await save.click();
  await expect(page.getByRole("button", { name: "Open local.txt" })).toBeVisible();
  await page.reload();
  await openReady(page);
  await page.getByLabel("Review a quote on this device").click();
  await page.getByText("Files on this device", { exact: true }).click();
  await page.getByRole("button", { name: "Open local.txt" }).click();
  await expect(page.getByRole("button", { name: "Use as current payment" })).toBeVisible();
  const hold = page.getByRole("button", { name: "Hold to delete local.txt" });
  await hold.scrollIntoViewIfNeeded();
  const box = await hold.boundingBox();
  if (!box) throw new Error("Hold-to-delete button is not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1350);
  await page.mouse.up();
  await expect(page.getByText("No files saved.")).toBeVisible();
});

test("opens translated local tools and restores a prior scenario without sending", async ({
  page,
}) => {
  let requests = 0;
  await page.unroute("**/api/generate-ui");
  await page.route("**/api/generate-ui", (r) => {
    requests++;
    return r.abort();
  });
  await page.evaluate(({ chatId, messages }) => {
    sessionStorage.setItem("truequote.chat", chatId);
    sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
  }, fixture);
  await page.reload();
  await openReady(page);
  const field = page.getByLabel("Ask a follow-up");
  await field.fill("Verken scenario’s");
  await field.press("Enter");
  const panel = page.getByRole("region", { name: "Follow-up answer" }).last();
  const limit = panel.getByLabel("Monthly budget (R)", { exact: true });
  await limit.fill("1000");
  await panel.getByLabel("Scenario name").fill("Plan");
  await panel.getByRole("button", { name: "Save scenario", exact: true }).click();
  await limit.fill("1200");
  await panel.getByRole("button", { name: "Update named scenario" }).click();
  await panel.getByText(/Earlier versions/).click();
  await panel.getByRole("button", { name: /Load 1 change ago/ }).click();
  await expect(limit).toHaveValue("1000");
  await field.fill("What could go wrong?");
  await field.press("Enter");
  await expect(panel.getByText("Restrictions to check first")).toBeVisible();
  expect(requests).toBe(0);
});
