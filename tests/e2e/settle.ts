import { expect, type Locator } from "@playwright/test";

/**
 * Waits until an element's box stops moving, then returns that settled box.
 *
 * Sheets, shelf cards and expanding accordions enter on a spring, so a box
 * read the instant Playwright sees the element can still be several frames
 * ahead of where it lands. A drag measured there starts off target and falls
 * short of the dismiss threshold; an option clicked there is still clipped by
 * its growing panel, so Playwright scrolls the page to reach it, the scroll
 * closes the list, and the click lands on a detached node.
 */
export async function settledBox(locator: Locator, timeout = 10_000) {
  await expect(locator).toBeVisible();
  const deadline = Date.now() + timeout;
  let previous = await locator.boundingBox();
  let steady = 0;
  while (Date.now() < deadline) {
    await locator.page().waitForTimeout(80);
    const box = await locator.boundingBox();
    if (box && previous && still(box, previous)) {
      steady += 1;
      if (steady >= 2) return box;
    } else {
      steady = 0;
    }
    previous = box ?? previous;
  }
  throw new Error("element box never settled before the timeout");
}

/** Clicks an element only once its box has stopped moving. */
export async function settledClick(locator: Locator, timeout = 10_000) {
  await settledBox(locator, timeout);
  await locator.click();
}

function still(a: { x: number; y: number; width: number; height: number }, b: typeof a) {
  return (
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}
