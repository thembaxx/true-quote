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
    alias: [
      {
        // next/font/local only resolves under the Next compiler.
        find: /^geist\/font\/mono$/,
        replacement: resolve(
          dirname(fileURLToPath(import.meta.url)),
          "tests/unit/stubs/geist-mono.ts",
        ),
      },
      {
        find: /^geist\/font\/sans$/,
        replacement: resolve(
          dirname(fileURLToPath(import.meta.url)),
          "tests/unit/stubs/geist-sans.ts",
        ),
      },
      {
        find: /^@\/(.*)$/,
        replacement: resolve(dirname(fileURLToPath(import.meta.url)), "src/$1"),
      },
      {
        find: "@",
        replacement: resolve(dirname(fileURLToPath(import.meta.url)), "src"),
      },
    ],
  },
  test: {
    include: ["tests/unit/**/*.test.{ts,tsx,js}"],
    environment: "node",
    // Keep isolation on: the store-backed suites (fault-consistency and
    // friends) share the sqlite file, so reusing a worker across files makes
    // failures depend on scheduling order. Measured ~62s with isolate:false
    // vs ~115s with it, but only the isolated run is deterministic.
  },
});
