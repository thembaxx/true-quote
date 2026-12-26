import { defineConfig, devices } from "@playwright/test";

// e2e reads CI the same way the old harness did: unset, '', '0', and
// 'false' mean a local run against the dev server (reused when present);
// CI serves the production build through the standalone server
// (`scripts/start-standalone.mjs`, the same entry the Docker image runs;
// the CI job runs `pnpm build` first).
const ci = !["", "0", "false"].includes(process.env.CI?.trim().toLowerCase() ?? "");

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PLAYWRIGHT_PORT");
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  // Playwright clears its output directory at startup. Keep the live
  // product eval reports and accessibility captures alongside it in CI.
  outputDir: "test-results/playwright",
  // The phone-deck scroll/snap interplay in Firefox can outlast a single
  // attempt under CI load (see clickSettledCardButton in desk.spec.ts);
  // retries absorb that one known flake class without masking a
  // consistently broken test, which still fails every attempt.
  retries: ci ? 2 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: ci ? [["list"], ["junit", { outputFile: "test-results/junit.xml" }]] : "list",
  use: {
    baseURL,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: ci
    ? {
        command: `node scripts/start-standalone.mjs -p ${port} -H 127.0.0.1`,
        url: baseURL,
        reuseExistingServer: false,
      }
    : {
        command: `pnpm exec next dev -p ${port} -H 127.0.0.1`,
        url: baseURL,
        reuseExistingServer: true,
      },
});
