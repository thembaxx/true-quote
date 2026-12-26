// Visual diff for key screens.
//
// Captures the entry, seeded results (light/dark, phone) and desktop results,
// then compares each PNG against a baseline folder with a tolerant per-pixel
// check: small anti-aliasing noise passes, real layout or colour changes fail.
// The baseline lives in the system temp folder (or VISUAL_BASELINE) by default
// so no binary images sit in the repo and no cross-OS baseline is assumed.
//
// Usage:
//   EVAL_BASE_URL=http://localhost:3000 node scripts/visual-diff.mjs
//   EVAL_BASE_URL=http://localhost:3000 node scripts/visual-diff.mjs --update
//   ... --threshold=0.02
import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

const BASE = (process.env.EVAL_BASE_URL ?? process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const OUT = process.env.VISUAL_OUT ?? join(tmpdir(), "quotedesk-evals", "visual-diff");
const BASELINE =
  process.env.VISUAL_BASELINE ?? join(tmpdir(), "quotedesk-evals", "visual-baseline");
const UPDATE = process.argv.includes("--update");
const THRESHOLD_ARG = process.argv.find((arg) => arg.startsWith("--threshold="));
const MAX_DIFF_FRACTION = THRESHOLD_ARG
  ? Number(THRESHOLD_ARG.slice("--threshold=".length))
  : 0.015;
const MAX_CHANNEL_DIFF = 28;

mkdirSync(OUT, { recursive: true });
mkdirSync(BASELINE, { recursive: true });

const MEDICAL = JSON.parse(readFileSync("tests/fixtures/medical-transcript.json", "utf8"));

function freshTranscript(fixture, tag) {
  const clone = JSON.parse(JSON.stringify(fixture));
  clone.chatId = `visual-${Date.now().toString(36)}-${tag}`;
  clone.messages = clone.messages.map((message, index) => ({
    ...message,
    id: `${clone.chatId}-m${index}`,
  }));
  return clone;
}

/** Minimal PNG decoder for Chromium screenshots (8-bit RGB/RGBA, non-interlaced). */
function decodePng(buffer) {
  const signature = "89504e470d0a1a0a";
  if (buffer.subarray(0, 8).toString("hex") !== signature) {
    throw new Error("Not a PNG file");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
        throw new Error(`Unsupported PNG format: depth ${bitDepth}, colour ${colorType}`);
      }
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
  }
  const channels = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  let pos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    const rowStart = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[pos + x];
      const left = x >= channels ? pixels[rowStart + x - channels] : 0;
      const up = y > 0 ? pixels[rowStart - stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[rowStart - stride + x - channels] : 0;
      let decoded = value;
      if (filter === 1) decoded = value + left;
      else if (filter === 2) decoded = value + up;
      else if (filter === 3) decoded = value + ((left + up) >> 1);
      else if (filter === 4) decoded = value + paeth(left, up, upLeft);
      pixels[rowStart + x] = decoded & 255;
    }
    pos += stride;
  }
  return { width, height, channels, pixels };
}

function comparePng(baselineBuffer, currentBuffer) {
  const a = decodePng(baselineBuffer);
  const b = decodePng(currentBuffer);
  if (a.width !== b.width || a.height !== b.height || a.channels !== b.channels) {
    return {
      ok: false,
      reason: `size changed ${a.width}x${a.height} -> ${b.width}x${b.height}`,
      fraction: 1,
      mean: 255,
    };
  }
  let differing = 0;
  let sum = 0;
  const total = a.width * a.height;
  for (let i = 0; i < a.pixels.length; i += a.channels) {
    let pixelDiffers = false;
    for (let c = 0; c < 3; c += 1) {
      const delta = Math.abs(a.pixels[i + c] - b.pixels[i + c]);
      sum += delta;
      if (delta > MAX_CHANNEL_DIFF) pixelDiffers = true;
    }
    if (pixelDiffers) differing += 1;
  }
  const fraction = differing / total;
  const mean = sum / (total * 3);
  return {
    ok: fraction <= MAX_DIFF_FRACTION,
    reason: `${(fraction * 100).toFixed(2)}% pixels differ, mean channel delta ${mean.toFixed(2)}`,
    fraction,
    mean,
  };
}

const SIGNATURES = [
  {
    name: "entry-light-390",
    width: 390,
    height: 844,
    theme: "light",
    path: "/app",
    ready: /A smarter way to compare/i,
  },
  {
    name: "entry-dark-390",
    width: 390,
    height: 844,
    theme: "dark",
    path: "/app",
    ready: /A smarter way to compare/i,
  },
  {
    name: "help-light-390",
    width: 390,
    height: 844,
    theme: "light",
    path: "/help",
    ready: /main/i,
    waitMain: true,
  },
  {
    name: "results-light-390",
    width: 390,
    height: 844,
    theme: "light",
    seeded: true,
  },
  {
    name: "results-dark-390",
    width: 390,
    height: 844,
    theme: "dark",
    seeded: true,
  },
  {
    name: "results-light-1440",
    width: 1440,
    height: 900,
    theme: "light",
    seeded: true,
  },
];

const browser = await chromium.launch();
let failed = 0;
try {
  for (const signature of SIGNATURES) {
    const context = await browser.newContext({
      viewport: { width: signature.width, height: signature.height },
      colorScheme: signature.theme === "dark" ? "dark" : "light",
      reducedMotion: "reduce",
    });
    await context.addInitScript((theme) => {
      try {
        localStorage.setItem("truequote.theme", theme);
      } catch {
        // The theme is optional for this capture.
      }
    }, signature.theme);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    if (signature.seeded) {
      await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded" });
      await page.evaluate(
        (seed) => {
          sessionStorage.setItem("truequote.chat", seed.chatId);
          sessionStorage.setItem(
            `truequote.messages.${seed.chatId}`,
            JSON.stringify(seed.messages),
          );
        },
        freshTranscript(MEDICAL, signature.name),
      );
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator('article[data-surface="card"]').first().waitFor({ timeout: 25000 });
    } else {
      await page.goto(BASE + signature.path, { waitUntil: "domcontentloaded" });
      if (signature.waitMain) await page.locator("main").first().waitFor({ timeout: 15000 });
      else await page.getByRole("heading", { name: signature.ready }).waitFor({ timeout: 15000 });
    }
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(600);
    // A dev server can flash its route loader while it recompiles; make sure
    // the expected surface is still on screen right before the capture.
    if (!signature.seeded && !signature.waitMain) {
      await page
        .getByLabel("What are you comparing?")
        .waitFor({ state: "visible", timeout: 15000 })
        .catch(() => {});
    }
    const currentPath = join(OUT, `${signature.name}.png`);
    await page.screenshot({ path: currentPath, animations: "disabled" });
    const baselinePath = join(BASELINE, `${signature.name}.png`);
    if (UPDATE || !existsSync(baselinePath)) {
      writeFileSync(baselinePath, readFileSync(currentPath));
      console.log(`  BASELINE ${signature.name} (${UPDATE ? "updated" : "created"})`);
    } else {
      const result = comparePng(readFileSync(baselinePath), readFileSync(currentPath));
      if (result.ok) {
        console.log(`  PASS ${signature.name} (${result.reason})`);
      } else {
        failed += 1;
        console.log(`  FAIL ${signature.name} (${result.reason})`);
        console.log(`       baseline: ${baselinePath}`);
        console.log(`       current:  ${currentPath}`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(`Visual diff baseline: ${BASELINE}`);
console.log(`Visual diff current:  ${OUT}`);
process.exit(failed === 0 ? 0 : 1);
