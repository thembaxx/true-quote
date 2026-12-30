// QuoteDesk offline worker. Navigations stay network-first and never cache a
// response; when the network is gone every same-origin page falls back to the
// offline desk (saved comparisons plus the in-tab draft). Only static build
// assets are cached so repeat visits stay light on slow connections.
const VERSION = "v3";
const STATIC_CACHE = `quotedesk-static-${VERSION}`;
const RUNTIME_CACHE = `quotedesk-runtime-${VERSION}`;
const PRECACHE = [
  "/logo-192.png",
  "/logo-512.png",
  "/logo-maskable-192.png",
  "/logo-maskable-512.png",
  "/logo-96.png",
  "/providers/absa.webp",
  "/providers/ackermans.webp",
  "/providers/bestmed.webp",
  "/providers/bonitas.webp",
  "/providers/capitec.svg",
  "/providers/discovery.webp",
  "/providers/fnb.svg",
  "/providers/gotyme.webp",
  "/providers/kingprice.webp",
  "/providers/medihelp.webp",
  "/providers/momentum.webp",
  "/providers/naked.webp",
  "/providers/nedbank.svg",
  "/providers/outsurance.webp",
  "/providers/santam.webp",
  "/providers/standardbank.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(STATIC_CACHE);
        await cache.addAll(PRECACHE);
      } catch {
        // A partial precache still leaves the offline fallback available.
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("quotedesk-") && key !== STATIC_CACHE && key !== RUNTIME_CACHE,
            )
            .map((key) => caches.delete(key)),
        );
      } catch {
        // Cache listing can fail in private windows; claiming still helps.
      }
      await self.clients.claim();
    })(),
  );
});

function isImmutableAsset(pathname) {
  return pathname.startsWith("/_next/static/") || pathname.startsWith("/fonts/");
}

function isRuntimeAsset(pathname) {
  return (
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/providers/") ||
    pathname.startsWith("/screenshots/") ||
    pathname.startsWith("/splash/") ||
    pathname === "/desk-coast.svg" ||
    pathname === "/manifest.webmanifest" ||
    /^\/(?:logo-|apple-icon\.png|icon\.(?:png|svg)|favicon\.ico)/.test(pathname)
  );
}

async function cacheFirst(request) {
  try {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      try {
        await cache.put(request, response.clone());
      } catch {
        // Quota or private-mode storage failures must not break the fetch.
      }
    }
    return response;
  } catch {
    return fetch(request);
  }
}

function staleWhileRevalidate(request, event) {
  const network = fetch(request).then(async (response) => {
    if (response.ok && response.type === "basic") {
      try {
        const cache = await caches.open(RUNTIME_CACHE);
        await cache.put(request, response.clone());
      } catch {
        // Ignore cache write failures.
      }
    }
    return response;
  });
  event.waitUntil(
    network.then(
      () => {},
      () => {},
    ),
  );
  return caches
    .open(RUNTIME_CACHE)
    .then(async (cache) => {
      const cached = await cache.match(request);
      return cached || network;
    })
    .catch(() => network);
}

function offlineResponse() {
  return new Response(
    `<!doctype html>
<html lang="en-ZA"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f6f7fb"><meta name="theme-color" content="#0d1018" media="(prefers-color-scheme: dark)"><title>Offline: QuoteDesk</title>
<style>:root{color-scheme:light;--bg:#f6f7fb;--surface:#ffffff;--ink:#282e3e;--muted:#2e3856;--line:#d9dde8;--accent:#2f3fd6;--on-accent:#ffffff;--catch:#7c3e06}html[data-theme="dark"]{color-scheme:dark;--bg:#0d1018;--surface:#151a26;--ink:#eef1f8;--muted:#c6cde0;--line:#2c3448;--accent:#b5beff;--on-accent:#0d1018;--catch:#ffc181}body{font:1.05rem/1.55 system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--ink);margin:auto;padding:calc(8vh + env(safe-area-inset-top)) 6vw calc(8vh + env(safe-area-inset-bottom));max-width:34rem}.brand{display:inline-flex;align-items:center;gap:.45rem;font-weight:700;font-size:1.15rem;letter-spacing:-.02em}textarea,button{display:block;font:inherit;color:inherit;background:var(--surface);border:1px solid var(--line);border-radius:.75rem;padding:.8rem;width:100%;box-sizing:border-box;margin:1rem 0}button{background:var(--accent);color:var(--on-accent);border:0;border-radius:999px;font-weight:600;min-height:44px;cursor:pointer}h1{font-size:1.8rem;letter-spacing:-.03em;margin:.75rem 0 .5rem}h2{font-size:1.2rem;margin-top:2rem}ul{list-style:none;padding:0;margin:0}li{background:var(--surface);border:1px solid var(--line);border-radius:.75rem;padding:.8rem;margin:.6rem 0}li strong{display:block}.catch{color:var(--catch);margin:.35rem 0}.note{font-size:1rem;color:var(--muted)}</style>
<main><span class="brand"><svg width="26" height="26" viewBox="0 0 100 100" fill="none" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M78.70 45.70C78.70 65.00 65.00 78.70 45.70 78.70C26.40 78.70 12.70 65.00 12.70 45.70C12.70 26.40 26.40 12.70 45.70 12.70C65.00 12.70 78.70 26.40 78.70 45.70ZM83.10 62.59C88.76 68.25 88.76 77.43 83.10 83.10C77.43 88.76 68.25 88.76 62.59 83.10L34.30 54.81C28.64 49.15 28.64 39.97 34.30 34.30C39.97 28.64 49.15 28.64 54.81 34.30Z"/></svg>QuoteDesk</span><h1>You're offline</h1><p>Saved comparisons on this device are readable below. Their figures are not rechecked while offline: reopen the desk to re-check them against the current rate tables. Keep writing here; your question stays in this tab.</p>
<section aria-labelledby="shelf-heading"><h2 id="shelf-heading">Saved on this device</h2><ul id="shelf"></ul><p id="shelf-note" class="note"></p></section>
<label>Your draft<textarea id="draft" rows="6" autocomplete="off"></textarea></label>
<p role="status" id="state"></p><button id="retry">Reopen QuoteDesk</button></main>
<script>
(function(){try{var s=null;try{s=localStorage.getItem("truequote.theme")}catch(e){}var d=s==="dark"||(s!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++)m[i].setAttribute("content",d?"#0d1018":"#f6f7fb")}catch(e){}})()
const draft=document.getElementById("draft"),state=document.getElementById("state"),key="truequote.composer"
const shelf=document.getElementById("shelf"),shelfNote=document.getElementById("shelf-note")
function failed(){state.textContent="Storage unavailable. Copy the draft before leaving this page."}
function money(n){try{return new Intl.NumberFormat("en-ZA",{style:"currency",currency:"ZAR",maximumFractionDigits:n%1?2:0}).format(n)}catch{return "R"+n}}
function showShelf(){try{const rows=JSON.parse(localStorage.getItem("truequote.saved")||"[]");if(!Array.isArray(rows)||!rows.length){shelfNote.textContent="No saved comparisons on this device. Reopen the desk when you are online.";return}rows.slice(0,6).forEach(function(row){if(!row||typeof row.provider!=="string"||typeof row.name!=="string"||typeof row.monthlyZar!=="number")return;const li=document.createElement("li");const title=document.createElement("strong");title.textContent=row.provider+" · "+row.name;const price=document.createElement("span");price.textContent=money(row.monthlyZar)+" a month · indicative";li.appendChild(title);if(typeof row.finePrintCatch==="string"&&row.finePrintCatch){const c=document.createElement("p");c.className="catch";c.textContent="The catch: "+row.finePrintCatch;li.appendChild(c)}li.appendChild(price);if(typeof row.savedAt==="number"&&row.savedAt>0){const d=document.createElement("p");d.className="note";d.textContent="Saved "+new Date(row.savedAt).toLocaleDateString("en-ZA")+" · not rechecked offline";li.appendChild(d)}shelf.appendChild(li)});if(!shelf.children.length)shelfNote.textContent="No readable saved comparisons on this device."}catch{shelfNote.textContent="Saved comparisons could not be read on this device."}}
showShelf()
try{draft.value=sessionStorage.getItem(key)||""}catch{failed()}
draft.addEventListener("input",()=>{try{sessionStorage.setItem(key,draft.value);state.textContent="Draft saved in this tab."}catch{failed()}})
window.addEventListener("online",()=>{state.textContent="Connection detected. Reopen the desk when ready."})
document.getElementById("retry").onclick=()=>location.reload()
</script></html>`,
    {
      headers: {
        "Content-Type": "text/html;charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      },
    },
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/desk-offline.js") return;

  // Every navigation is network-first: offline gets the fallback page, online
  // gets the live server response. HTML is never stored in a cache.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => offlineResponse()));
    return;
  }

  // API responses stay out of the cache.
  if (url.pathname.startsWith("/api/")) return;

  if (isImmutableAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (isRuntimeAsset(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});
