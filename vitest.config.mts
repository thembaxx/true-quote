import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Unit and handler tests that the bespoke check scripts cannot express
 * (they run under Node type-stripping, which cannot load JSX or call Next
 * route handlers in a request-shaped way). The domain checks in scripts/
 * stay the contract for pure logic; this suite covers the HTTP surface and
 * component behaviour. Run with `pnpm test`.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(dirname(fileURLToPath(import.meta.url)), "src"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
