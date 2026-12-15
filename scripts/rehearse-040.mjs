// Run with the current standalone build and optionally a previous standalone server.js.
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
const data = mkdtempSync(join(tmpdir(), "qd-rehearsal-"));
const children = new Set();
async function boot(port, entry = ".next/standalone/server.js") {
  const server = fork(resolve(entry), [], {
    windowsHide: true,
    env: {
      ...process.env,
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      DATA_DIR: data,
      NODE_PATH: resolve("node_modules"),
    },
  });
  children.add(server);
  server.once("exit", () => children.delete(server));
  const base = "http://127.0.0.1:" + port + "/api/";
  for (let i = 0; i < 60 && children.has(server); i++) {
    await delay(250);
    const res = await fetch(base + "health").catch(() => null);
    if (!res) continue;
    const state = await res.json();
    assert.equal(state.store, "configured");
    assert.equal(state.database, "ok");
    assert.equal(state.ok, true);
    console.log(
      "Healthy",
      port,
      "Contact configured",
      state.contactConfigured,
      "Model configured",
      state.modelKeyConfigured,
    );
    return (body) =>
      fetch(base + "partners", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
  }
  throw Error("Server not ready");
}
async function stop() {
  await Promise.all(
    [...children].map(async (s) => {
      const end = once(s, "exit");
      s.kill();
      await end;
    }),
  );
}
try {
  const a = await boot(3418);
  const b = await boot(3419);
  const response = await a({
    action: "start",
    offers: [{ provider: "Test", name: "Fixture", monthlyZar: 100, savedAt: 1 }],
  });
  assert(response.ok);
  const { host, guest } = await response.json();
  const votes = await Promise.all([
    a({ action: "vote", key: host, pick: 0, priority: "Fewer restrictions" }),
    b({ action: "vote", key: guest, pick: null, priority: "More information first" }),
  ]);
  assert.deepEqual(votes.map((r) => r.headers.get("X-Room-Revision")).sort(), ["1", "2"]);
  await stop();
  const c = await boot(3418);
  const stream = await c({ action: "watch", key: guest });
  const reader = stream.body.getReader();
  const state = JSON.parse(new TextDecoder().decode((await reader.read()).value));
  await reader.cancel();
  assert.equal(state.revision, 2);
  assert.equal(state.owner.pick, 0);
  assert.equal(state.partner.priority, "More information first");
  assert.equal((await c({ action: "end", key: host })).status, 204);
  await stop();
  const d = await boot(3419, process.argv[2]);
  assert.equal((await d({ action: "watch", key: guest })).status, 410);
  console.log(
    "Concurrent votes, replacement and revocation passed",
    process.argv[2] ? "with rollback" : "with restart",
  );
} finally {
  await stop();
  rmSync(data, { recursive: true, force: true, maxRetries: 3 });
}
