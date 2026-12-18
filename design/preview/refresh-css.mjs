import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const next = new URL("../../.next/", import.meta.url);
const chunks = new URL("static/chunks/", next);
const candidates = readdirSync(chunks).filter((name) => {
  if (!name.endsWith(".css")) return false;
  const css = readFileSync(new URL(name, chunks), "utf8");
  return css.includes("--graph-accent:") && css.includes(".range-control");
});

if (candidates.length !== 1) {
  throw new Error(`Expected one QuoteDesk global stylesheet, found ${candidates.length}. Run pnpm build first.`);
}

// Keep relative asset URLs in the original Next.js chunk working.
writeFileSync(new URL("elyx-preview.css", next), `@import ${JSON.stringify(`./static/chunks/${candidates[0]}`)};\n`);
