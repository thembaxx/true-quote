// Serve the production build the way the Docker image does.
//
// `next.config.ts` uses output: "standalone", so `next start` warns that it
// does not serve the build that ships. The standalone server also expects
// public/ and .next/static/ inside .next/standalone; Next does not copy them.
// This script copies both when the build changed (tracked by .next/BUILD_ID),
// then boots .next/standalone/server.js on PORT/HOSTNAME. `pnpm start` runs
// it, so the README, CI, Playwright's webServer and the load tests all hit
// the same process layout that runs in production.
//
// Usage: node scripts/start-standalone.mjs [-p 3000] [-H 0.0.0.0]
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const standalone = join(root, ".next", "standalone");
const entry = join(standalone, "server.js");

const args = process.argv.slice(2);
function option(short, long, fallback) {
  const index = args.findIndex((arg) => arg === short || arg === long);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}
const port = option("-p", "--port", process.env.PORT ?? "3000");
// Ignore an inherited HOSTNAME: Docker and some shells set it to the machine
// name, which the standalone server would otherwise try to bind.
const hostname = option("-H", "--hostname", "0.0.0.0");

if (!existsSync(entry)) {
  console.error("No build at .next/standalone/server.js. Run `pnpm build` first.");
  process.exit(1);
}

const buildIdPath = join(root, ".next", "BUILD_ID");
const buildId = existsSync(buildIdPath) ? readFileSync(buildIdPath, "utf8").trim() : "";
const marker = join(standalone, ".next", "standalone-sync.json");
const staticDir = join(standalone, ".next", "static");
const publicDir = join(standalone, "public");

function syncedBuild() {
  try {
    return JSON.parse(readFileSync(marker, "utf8")).buildId ?? "";
  } catch {
    return "";
  }
}

// Copy in place instead of replacing the folder, so a second local server
// (another Playwright run on a different port) never deletes files mid-read.
if (!buildId || syncedBuild() !== buildId || !existsSync(staticDir) || !existsSync(publicDir)) {
  for (const [from, to] of [
    [join(root, ".next", "static"), staticDir],
    [join(root, "public"), publicDir],
  ]) {
    if (existsSync(from)) cpSync(from, to, { recursive: true, force: true });
  }
  if (buildId) {
    mkdirSync(dirname(marker), { recursive: true });
    writeFileSync(marker, JSON.stringify({ buildId }));
  }
}

const child = spawn(process.execPath, [entry], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, PORT: port, HOSTNAME: hostname },
});
let shuttingDown = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    child.kill(signal);
    const timer = setTimeout(() => {
      if (child.exitCode === null) child.kill("SIGKILL");
    }, 10_000);
    timer.unref();
  });
}
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
