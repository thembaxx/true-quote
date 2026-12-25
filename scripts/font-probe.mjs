import { chromium } from "@playwright/test";
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (u.match(/GeistSmart|woff/i))
      errors.push("FAIL font " + u + " => " + r.failure()?.errorText);
  });
  await page.goto("http://127.0.0.1:3000/help", { waitUntil: "networkidle", timeout: 20000 });
  await page.waitForTimeout(2000);
  const info = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const root = getComputedStyle(document.documentElement);
    return {
      bodyFontFamily: body.fontFamily,
      bodyFontFeatureSettings: body.fontFeatureSettings,
      bodyLetterSpacing: body.letterSpacing,
      rootFontPalette: root.fontPalette,
      bodyFontPalette: body.fontPalette,
      rootColorScheme: root.getPropertyValue("color-scheme").trim(),
    };
  });
  const fontStatus = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].map((f) => f.family + "/" + f.status);
  });
  console.log("errors:", JSON.stringify(errors));
  console.log("fonts:", JSON.stringify(fontStatus));
  console.log("computed:", JSON.stringify(info, null, 2));
  await browser.close();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
