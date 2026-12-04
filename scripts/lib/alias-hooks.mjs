// Lets the check scripts import the app's TypeScript directly, with the same
// "@/..." alias the app uses. Node 26 strips the types, so nothing is built.

import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..", "..", "src");

const isFile = (path) => existsSync(path) && !path.endsWith("/") && !path.endsWith("\\");

function candidate(base) {
  for (const path of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) {
    if (isFile(path)) return path;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
      const found = candidate(join(root, specifier.slice(2)));
      if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
    }

    // Extensionless relative imports inside the app's own TypeScript.
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parent = dirname(fileURLToPath(context.parentURL));
      const base = resolve(parent, specifier);
      if (existsSync(base) && /\.[a-z]+$/i.test(base)) return next(specifier, context);
      const found = candidate(base);
      if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
    }

    return next(specifier, context);
  },
});
