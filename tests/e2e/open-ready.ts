import type { Page } from "@playwright/test";

/**
 * Waits until the desk is interactive: the launch splash (rendered until the
 * chat id mints) is gone, IntentBar has mounted (it measures
 * `quotedesk.editable` from its restore effect) and the composer field has
 * finished revealing (the streamed `loading.tsx` fallback can still hold the
 * page in its loading state for a beat after the effect runs). A tap,
 * keystroke or offline toggle before that lands on the server HTML and is
 * lost when hydration swaps the node, which on a cold build is a real second
 * or more.
 */
export async function openReady(page: Page, timeout = 30_000) {
  await page.waitForFunction(
    () => {
      if (performance.getEntriesByName("quotedesk.editable").length === 0) return false;
      if (document.querySelector(".launch-mark")) return false;
      const field = document.querySelector<HTMLElement>("[data-composer-field]");
      if (!field) return false;
      const box = field.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    },
    undefined,
    { timeout },
  );
}
