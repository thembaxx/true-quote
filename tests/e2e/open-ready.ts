import type { Page } from "@playwright/test";

/**
 * Waits until the desk is interactive: the launch splash (rendered until the
 * chat id mints) is gone and IntentBar has mounted (it measures
 * `quotedesk.editable` from its restore effect). A tap or keystroke before
 * that lands on the server HTML and is lost when hydration swaps the node,
 * which on a cold build is a real second or more.
 */
export async function openReady(page: Page, timeout = 30_000) {
  await page.waitForFunction(
    () =>
      performance.getEntriesByName("quotedesk.editable").length > 0 &&
      !document.querySelector(".launch-mark"),
    undefined,
    { timeout },
  );
}
