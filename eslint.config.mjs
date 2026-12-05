import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Installed agent skills, not this app: their scripts are CommonJS and their
    // examples deliberately use `any`. Linting them fails the build gate on code we
    // do not own and would never change.
    ".agents/**",
    ".claude/**",
    // Local runtime data and downloaded design references.
    ".data/**",
    "design/**",
  ]),
]);

export default eslintConfig;
