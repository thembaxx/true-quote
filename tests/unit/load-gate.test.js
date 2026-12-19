import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { it, expect } from "vitest";

async function probe(body, forecast) {
  const server = createServer((req, res) => {
    res.writeHead(req.url === "/api/health" ? 200 : 404, { "Content-Type": "application/json" });
    res.end(body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const child = spawn(
      process.execPath,
      [
        "scripts/load-test.mjs",
        "--base-url",
        `http://127.0.0.1:${server.address().port}`,
        "--forecast-rps",
        String(forecast),
        "--p95-ms",
        "10000",
        "--requests",
        "2",
      ],
      { windowsHide: true },
    );
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    const [code] = await once(child, "close");
    return { code, output };
  } finally {
    server.close();
  }
}

it("fails the release gate for an HTTP 200 with a broken database", async () => {
  const result = await probe(JSON.stringify({ ok: true, database: "unavailable" }), 0.01);
  expect(result.code).toBe(1);
  expect(result.output).toContain("errors: 2");
}, 15000);

it("fails the release gate when fast responses miss the throughput target", async () => {
  const result = await probe(JSON.stringify({ ok: true, database: "ok" }), 1_000_000);
  expect(result.code).toBe(1);
  expect(result.output).toContain("errors: 0");
  expect(result.output).toContain("3x forecast: >= 3000000 rps -> FAIL");
}, 15000);
