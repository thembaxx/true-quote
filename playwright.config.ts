import { defineConfig, devices } from "@playwright/test";

// e2e reads CI the same way the old harness did: unset, '', '0', and
// 'false' mean a local run against the dev server (reused when present);
// CI serves the production build started from `pnpm start` (the CI job
// runs `pnpm build` first).
const ci = !["", "0", "false"].includes(process.env.CI?.trim().toLowerCase() ?? "");

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: ci ? [["list"], ["junit", { outputFile: "test-results/junit.xml" }]] : "list",
  use: {
    baseURL: "http://localhost:3000",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: ci
    ? {
        command: "pnpm start",
        url: "http://localhost:3000",
        reuseExistingServer: false,
      }
    : {
        command: "pnpm dev",
        url: "http://localhost:3000",
        reuseExistingServer: true,
      },
});
