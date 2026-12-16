// Only handle a failed navigation to the comparison desk. Never cache a response.
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/") return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · QuoteDesk</title>
<style>body{color-scheme:light dark;font:1.1rem/1.55 system-ui;background:Canvas;color:CanvasText;margin:auto;padding:10vh 6vw;max-width:34rem}textarea,button{display:block;font:inherit;color:inherit;background:Canvas;border:1px solid;border-radius:.65rem;padding:.8rem;width:100%;box-sizing:border-box;margin:1rem 0}button{background:#203dbb;color:white}h1{font-size:1.8rem}</style>
<main><strong>QuoteDesk</strong><h1>You're offline</h1><p>Keep writing here. Your question stays in this tab. Reopen the desk to review it before sending.</p>
<label>Your draft<textarea id="draft" rows="6" autocomplete="off"></textarea></label>
<p role="status" id="state"></p><button id="retry">Reopen QuoteDesk</button></main>
<script>
const draft=document.getElementById("draft"),state=document.getElementById("state"),key="truequote.composer"
function failed(){state.textContent="Storage unavailable. Copy the draft before leaving this page."}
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
