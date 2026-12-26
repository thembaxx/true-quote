// Live HTTP eval: the contract of every public route and API guard against a
// running server. Deterministic, no model spend, no network beyond BASE_URL.
//
// Run against a dev or production server:
//   EVAL_BASE_URL=http://localhost:3000 pnpm eval:api
// (or set BASE_URL; default http://localhost:3000).
//
// The checks prove the deploy surface a reader and an agent actually reach:
// public pages render with one main landmark and their canonical metadata,
// the 404 route offers a way back, safety headers are present everywhere,
// API write routes refuse malformed, foreign, oversized and unverifiable
// requests before any model or store work, and the health, manifest, OCR and
// search surfaces answer in the shape the app promises.

const BASE = (process.env.EVAL_BASE_URL ?? process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);

let passed = 0;
let failed = 0;
const failures = [];

function check(section, name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  PASS ${name}${detail ? ` (${detail})` : ""}`);
  } else {
    failed += 1;
    failures.push(`${section}: ${name}${detail ? ` (${detail})` : ""}`);
    console.log(`  FAIL ${name}${detail ? ` (${detail})` : ""}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

async function request(path, init = {}) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(BASE + path, { redirect: "manual", ...init });
      const text = await res.text();
      return { status: res.status, headers: res.headers, text };
    } catch (error) {
      if (attempt === 2) {
        return { status: 0, headers: new Headers(), text: `fetch error: ${error.message}` };
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  return { status: 0, headers: new Headers(), text: "fetch error: retries exhausted" };
}

/* ------------------------------------------------------------------ */
/* Reachability                                                        */
/* ------------------------------------------------------------------ */

section(`Server (${BASE})`);
const reachable = await request("/");
check("server", "answers /", reachable.status === 200, `status ${reachable.status}`);
if (reachable.status === 0) {
  console.log(
    "\nAPI EVALS: server unreachable. Start one with `pnpm dev` or `pnpm build && pnpm start`.",
  );
  process.exit(1);
}

/* ------------------------------------------------------------------ */
/* Public pages: render, landmarks, metadata, recovery                 */
/* ------------------------------------------------------------------ */

section("Public pages");
const PUBLIC_ROUTES = ["/", "/app", "/help", "/privacy", "/data-usage", "/accessibility"];
for (const path of PUBLIC_ROUTES) {
  const res = await request(path);
  // Strip streamed script payloads and templates: dev transports repeat the
  // rendered markup inside them, so counting the raw bytes double-counts.
  const html = res.text
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<template[\s\S]*?<\/template>/gi, "");
  check(
    "pages",
    `${path} 200 HTML`,
    res.status === 200 && /text\/html/i.test(res.headers.get("content-type") ?? ""),
    `status ${res.status}`,
  );
  // A streamed dev response carries the loading fallback (`loading.tsx`) as
  // well as the resolved page; the live DOM's single main landmark is checked
  // in ui-evals and accessibility-audit. Here the HTML only has to carry one.
  const mainCount = (html.match(/<main[\s>]/g) ?? []).length;
  check("pages", `${path} renders a main landmark`, mainCount >= 1, `${mainCount} found`);
  const h1Count = (html.match(/<h1[\s>]/g) ?? []).length;
  check("pages", `${path} has one h1`, h1Count === 1, `${h1Count} found`);
  check("pages", `${path} declares en-ZA`, /<html[^>]*\blang="en-ZA"/.test(html));
  check(
    "pages",
    `${path} declares a canonical link`,
    /<link[^>]*rel="canonical"[^>]*href="https:\/\//.test(html),
  );
  check(
    "pages",
    `${path} has a title`,
    /<title>[^<]+<\/title>/.test(html),
    (html.match(/<title>([^<]+)<\/title>/) ?? [])[1] ?? "",
  );
  check("pages", `${path} no em-dash in served title`, !/<title>[^<]*\u2014/.test(html));
}

{
  const notFound = await request("/this-route-does-not-exist");
  check(
    "not-found",
    "unknown route answers 404",
    notFound.status === 404,
    `status ${notFound.status}`,
  );
  check("not-found", "offers a way back to the desk", /Back to QuoteDesk/.test(notFound.text));
  check("not-found", "offers help as the second step", /Search help/.test(notFound.text));
  const apiMissing = await request("/api/not-a-route");
  check(
    "not-found",
    "unknown api route is not 200",
    apiMissing.status >= 400,
    `status ${apiMissing.status}`,
  );
}

/* ------------------------------------------------------------------ */
/* Safety headers                                                      */
/* ------------------------------------------------------------------ */

section("Safety headers");
for (const [label, res] of [
  ["home", reachable],
  ["health", await request("/api/health")],
  [
    "decision guard",
    await request("/api/decision", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "x",
    }),
  ],
]) {
  const csp = res.headers.get("content-security-policy") ?? "";
  check("headers", `${label}: CSP default-src self`, csp.includes("default-src 'self'"));
  check("headers", `${label}: CSP blocks objects`, csp.includes("object-src 'none'"));
  check("headers", `${label}: CSP locks base-uri`, csp.includes("base-uri 'self'"));
  check("headers", `${label}: CSP locks form-action`, csp.includes("form-action 'self'"));
  check(
    "headers",
    `${label}: HSTS set`,
    /max-age=\d+/.test(res.headers.get("strict-transport-security") ?? ""),
  );
  check(
    "headers",
    `${label}: nosniff set`,
    res.headers.get("x-content-type-options") === "nosniff",
  );
  check(
    "headers",
    `${label}: referrer policy set`,
    res.headers.get("referrer-policy") === "strict-origin-when-cross-origin",
  );
  const permissions = res.headers.get("permissions-policy") ?? "";
  check(
    "headers",
    `${label}: camera closed and microphone restricted`,
    /camera=\(\)/.test(permissions) && /microphone=\((?:self)?\)/.test(permissions),
    permissions,
  );
  check("headers", `${label}: no x-powered-by`, res.headers.get("x-powered-by") === null);
}

/* ------------------------------------------------------------------ */
/* Search, agent and app surfaces                                      */
/* ------------------------------------------------------------------ */

section("Discovery surfaces");
{
  const robots = await request("/robots.txt");
  check("discovery", "robots.txt served", robots.status === 200 && /Sitemap:/.test(robots.text));
  check("discovery", "robots.txt disallows /api/", /Disallow:\s*\/api\//.test(robots.text));
  check(
    "discovery",
    "robots.txt welcomes AI crawlers",
    /GPTBot/.test(robots.text) && /ClaudeBot/.test(robots.text),
  );

  const sitemap = await request("/sitemap.xml");
  const locs = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  check(
    "discovery",
    "sitemap.xml served",
    sitemap.status === 200 && locs.length >= 5,
    `${locs.length} urls`,
  );
  check(
    "discovery",
    "sitemap lists no api routes",
    locs.every((url) => !url.includes("/api/")),
  );

  const llms = await request("/llms.txt");
  check(
    "discovery",
    "llms.txt opens with QuoteDesk",
    llms.status === 200 && llms.text.startsWith("# QuoteDesk"),
  );
  check(
    "discovery",
    "llms.txt carries the alternate link header",
    (llms.headers.get("link") ?? "").includes("llms-full.txt"),
  );

  const llmsFull = await request("/llms-full.txt");
  check(
    "discovery",
    "llms-full.txt is substantive",
    llmsFull.status === 200 && llmsFull.text.length > 1500,
    `${llmsFull.text.length} chars`,
  );

  const manifest = await request("/manifest.webmanifest");
  let manifestJson = null;
  try {
    manifestJson = JSON.parse(manifest.text);
  } catch {
    manifestJson = null;
  }
  check("discovery", "manifest is valid JSON", manifest.status === 200 && manifestJson !== null);
  check(
    "discovery",
    "manifest names the app",
    Boolean(manifestJson?.name) && Boolean(manifestJson?.short_name),
    manifestJson?.name ?? "",
  );
  check(
    "discovery",
    "manifest has a start url and display mode",
    manifestJson?.start_url === "/app" && Boolean(manifestJson?.display),
  );
  check(
    "discovery",
    "manifest icons present",
    Array.isArray(manifestJson?.icons) && manifestJson.icons.length > 0,
  );

  const og = await fetch(BASE + "/opengraph-image");
  check(
    "discovery",
    "og image answers PNG",
    og.status === 200 && (og.headers.get("content-type") ?? "").startsWith("image/png"),
    `${og.status} ${og.headers.get("content-type")}`,
  );
}

/* ------------------------------------------------------------------ */
/* Health                                                              */
/* ------------------------------------------------------------------ */

section("Health");
{
  const health = await request("/api/health");
  let body = null;
  try {
    body = JSON.parse(health.text);
  } catch {
    body = null;
  }
  check(
    "health",
    "answers 200 or 503",
    health.status === 200 || health.status === 503,
    `status ${health.status}`,
  );
  check(
    "health",
    "JSON shape present",
    body !== null &&
      typeof body.ok === "boolean" &&
      typeof body.store === "string" &&
      typeof body.database === "string",
  );
  check("health", "reports model key state", typeof body?.modelKeyConfigured === "boolean");
  check("health", "reports contact channel state", typeof body?.contactConfigured === "boolean");
  check(
    "health",
    "names no directory path",
    !/DATA_DIR|[A-Za-z]:\\|\/Users\/|\/var\/lib\//.test(health.text),
    "safe",
  );
}

/* ------------------------------------------------------------------ */
/* Write route guards: generate-ui                                     */
/* ------------------------------------------------------------------ */

section("Generate route guards");
{
  const get = await request("/api/generate-ui");
  check("generate", "GET is 405", get.status === 405, `status ${get.status}`);

  const wrongType = await request("/api/generate-ui", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "hello",
  });
  check(
    "generate",
    "non-JSON content type is 415",
    wrongType.status === 415,
    `status ${wrongType.status}`,
  );

  const foreign = await request("/api/generate-ui", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://evil.example" },
    body: JSON.stringify({}),
  });
  check("generate", "foreign origin is 403", foreign.status === 403, `status ${foreign.status}`);

  const crossSite = await request("/api/generate-ui", {
    method: "POST",
    headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
    body: JSON.stringify({}),
  });
  check(
    "generate",
    "cross-site fetch metadata is 403",
    crossSite.status === 403,
    `status ${crossSite.status}`,
  );

  const malformed = await request("/api/generate-ui", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  });
  check(
    "generate",
    "malformed JSON is 400",
    malformed.status === 400,
    `status ${malformed.status}`,
  );

  const empty = await request("/api/generate-ui", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  check("generate", "empty body is 400", empty.status === 400, `status ${empty.status}`);
  check("generate", "error is JSON with a message", /"error"/.test(empty.text));

  const oversized = await request("/api/generate-ui", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pad: "x".repeat(1_100_000) }),
  });
  check(
    "generate",
    "oversized body is 413",
    oversized.status === 413,
    `status ${oversized.status}`,
  );

  const badId = await request("/api/generate-ui", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "../bad", messages: [] }),
  });
  check("generate", "unsafe chat id is 400", badId.status === 400, `status ${badId.status}`);
}

/* ------------------------------------------------------------------ */
/* Write route guards: decision (the lock gate)                        */
/* ------------------------------------------------------------------ */

section("Decision route guards");
{
  const get = await request("/api/decision");
  check("decision", "GET is 405", get.status === 405, `status ${get.status}`);

  const wrongType = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "action=propose",
  });
  check(
    "decision",
    "non-JSON content type is 415",
    wrongType.status === 415,
    `status ${wrongType.status}`,
  );

  const foreign = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://evil.example" },
    body: JSON.stringify({}),
  });
  check("decision", "foreign origin is 403", foreign.status === 403, `status ${foreign.status}`);

  const malformed = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "not json",
  });
  check(
    "decision",
    "malformed JSON is 400",
    malformed.status === 400,
    `status ${malformed.status}`,
  );

  const unknownAction = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "approve" }),
  });
  check(
    "decision",
    "unknown action is 400",
    unknownAction.status === 400,
    `status ${unknownAction.status}`,
  );

  const unsafeChat = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "propose",
      chatId: "../escape",
      quote: {
        productId: "bonstart-plus",
        category: "medical",
        provider: "Bonitas",
        name: "BonStart Plus",
        monthlyZar: 6201,
      },
    }),
  });
  check(
    "decision",
    "unsafe chat id is 400",
    unsafeChat.status === 400,
    `status ${unsafeChat.status}`,
  );

  const unknownTurn = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "propose",
      chatId: "eval-no-such-chat",
      turnId: "eval-no-such-turn",
      quote: {
        productId: "bonstart-plus",
        category: "medical",
        provider: "Bonitas",
        name: "BonStart Plus",
        monthlyZar: 6201,
      },
    }),
  });
  let unknownTurnBody = null;
  try {
    unknownTurnBody = JSON.parse(unknownTurn.text);
  } catch {
    unknownTurnBody = null;
  }
  check(
    "decision",
    "unjournalled turn is refused 409",
    unknownTurn.status === 409,
    `status ${unknownTurn.status}`,
  );
  check(
    "decision",
    "refusal names the missing record",
    unknownTurnBody?.code === "unknown_turn" &&
      /not on the server record/i.test(unknownTurnBody?.error ?? ""),
  );
  check("decision", "refusal issues no decision id", unknownTurnBody?.decisionId === undefined);

  const unknownDecision = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "confirm", decisionId: "eval-not-a-decision", consent: true }),
  });
  let unknownDecisionBody = null;
  try {
    unknownDecisionBody = JSON.parse(unknownDecision.text);
  } catch {
    unknownDecisionBody = null;
  }
  check(
    "decision",
    "unknown proposal cannot confirm",
    unknownDecision.status === 409,
    `status ${unknownDecision.status}`,
  );
  check(
    "decision",
    "unknown confirm issues no reference",
    unknownDecisionBody?.reference === undefined,
  );
  check(
    "decision",
    "unknown confirm error is plain copy",
    typeof unknownDecisionBody?.error === "string" && unknownDecisionBody.error.length > 0,
  );

  const oversized = await request("/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pad: "x".repeat(1_100_000) }),
  });
  check(
    "decision",
    "oversized body is 413",
    oversized.status === 413,
    `status ${oversized.status}`,
  );
}

/* ------------------------------------------------------------------ */
/* Resume and OCR surfaces                                             */
/* ------------------------------------------------------------------ */

section("Resume and OCR");
{
  const resumeMissing = await request("/api/generate-ui/resume");
  check(
    "resume",
    "missing id never 5xx",
    resumeMissing.status < 500,
    `status ${resumeMissing.status}`,
  );
  const resumeUnknown = await request("/api/generate-ui/resume?id=eval-no-such-chat");
  check(
    "resume",
    "unknown id answers 204 empty",
    resumeUnknown.status === 204,
    `status ${resumeUnknown.status}`,
  );
  const resumeUnsafe = await request("/api/generate-ui/resume?id=..%2F..%2Fetc");
  check(
    "resume",
    "unsafe id never 5xx",
    resumeUnsafe.status < 500,
    `status ${resumeUnsafe.status}`,
  );

  const worker = await request("/api/ocr/worker.js");
  check(
    "ocr",
    "worker asset served as JavaScript",
    worker.status === 200 && /javascript/i.test(worker.headers.get("content-type") ?? ""),
    `status ${worker.status}`,
  );
  check(
    "ocr",
    "worker asset is nosniff",
    worker.headers.get("x-content-type-options") === "nosniff",
  );
  const workerCsp = worker.headers.get("content-security-policy") ?? "";
  check(
    "ocr",
    "worker CSP allows only self and wasm",
    workerCsp.includes("default-src 'self'") &&
      workerCsp.includes("wasm-unsafe-eval") &&
      !workerCsp.includes("script-src 'self' 'unsafe-inline'"),
  );
  const badAsset = await request("/api/ocr/not-an-asset");
  check("ocr", "unknown asset is 404", badAsset.status === 404, `status ${badAsset.status}`);
  const traversal = await request("/api/ocr/..%2F..%2Fpackage.json");
  check("ocr", "traversal attempt is 404", traversal.status === 404, `status ${traversal.status}`);
}

/* ------------------------------------------------------------------ */
/* No file or config leaks                                             */
/* ------------------------------------------------------------------ */

section("No leaks");
for (const path of ["/.env", "/.env.local", "/package.json", "/.git/config"]) {
  const res = await request(path);
  check("leaks", `${path} is not served`, res.status !== 200, `status ${res.status}`);
}

/* ------------------------------------------------------------------ */

console.log(
  `\nAPI EVALS: ${passed}/${passed + failed} checks passed (${Math.round((passed / (passed + failed)) * 100)}%)`,
);
if (failures.length) {
  console.log("Failures:");
  for (const failure of failures) console.log(`  - ${failure}`);
}
process.exit(failed === 0 ? 0 : 1);
