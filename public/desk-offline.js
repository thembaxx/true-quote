// Only handle a failed navigation to the comparison desk. Never cache a response.
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !["/", "/app"].includes(url.pathname)) return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html>
<html lang="en-ZA"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline: QuoteDesk</title>
<style>body{color-scheme:light dark;font:1.05rem/1.55 system-ui,-apple-system,sans-serif;background:#fcfaf4;color:#102f2b;margin:auto;padding:8vh 6vw;max-width:34rem}.brand{display:inline-flex;align-items:center;gap:.45rem;font-weight:700;font-size:1.15rem;letter-spacing:-.02em}textarea,button{display:block;font:inherit;color:inherit;background:Canvas;border:1px solid;border-radius:.75rem;padding:.8rem;width:100%;box-sizing:border-box;margin:1rem 0}button{background:#004e44;color:#fff;border:0;border-radius:999px;font-weight:600;min-height:44px;cursor:pointer}@media(prefers-color-scheme:dark){body{background:#0b1d1b;color:#fff9ec}button{background:#96e3ca;color:#092821}}h1{font-size:1.8rem;letter-spacing:-.03em;margin:.75rem 0 .5rem}h2{font-size:1.2rem;margin-top:2rem}ul{list-style:none;padding:0;margin:0}li{border:1px solid;border-radius:.75rem;padding:.8rem;margin:.6rem 0}li strong{display:block}.catch{color:#75300f;margin:.35rem 0}@media(prefers-color-scheme:dark){.catch{color:#ffc181}}.note{font-size:1rem}</style>
<main><span class="brand"><svg width="26" height="26" viewBox="0 0 100 100" fill="none" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M78.70 45.70C78.70 65.00 65.00 78.70 45.70 78.70C26.40 78.70 12.70 65.00 12.70 45.70C12.70 26.40 26.40 12.70 45.70 12.70C65.00 12.70 78.70 26.40 78.70 45.70ZM83.10 62.59C88.76 68.25 88.76 77.43 83.10 83.10C77.43 88.76 68.25 88.76 62.59 83.10L34.30 54.81C28.64 49.15 28.64 39.97 34.30 34.30C39.97 28.64 49.15 28.64 54.81 34.30Z"/></svg>QuoteDesk</span><h1>You're offline</h1><p>Saved comparisons on this device are readable below. Their figures are not rechecked while offline: reopen the desk to re-check them against the current rate tables. Keep writing here; your question stays in this tab.</p>
<section aria-labelledby="shelf-heading"><h2 id="shelf-heading">Saved on this device</h2><ul id="shelf"></ul><p id="shelf-note" class="note"></p></section>
<label>Your draft<textarea id="draft" rows="6" autocomplete="off"></textarea></label>
<p role="status" id="state"></p><button id="retry">Reopen QuoteDesk</button></main>
<script>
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
              "Content-Security-Policy":
                "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
            },
          },
        ),
    ),
  );
});
