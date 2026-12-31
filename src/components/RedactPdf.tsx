"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Checkbox } from "./ui/Checkbox";
type Box = { x: number; y: number; width: number; height: number };
const button =
  "min-h-11 px-2 font-medium text-accent disabled:text-ink-muted disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60";
async function draw(doc: PDFDocumentProxy, page: number, boxes: Box[]) {
  const source = await doc.getPage(page);
  const size = source.getViewport({ scale: 1 });
  const viewport = source.getViewport({
    scale: Math.min(2, 1800 / Math.max(size.width, size.height)),
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await source.render({ canvas, viewport, background: "white" }).promise;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "black";
    for (const b of boxes) {
      const x = (canvas.width * b.x) / 100,
        y = (canvas.height * b.y) / 100;
      ctx.fillRect(
        Math.floor(x) - 1,
        Math.floor(y) - 1,
        Math.ceil((canvas.width * b.width) / 100) + 3,
        Math.ceil((canvas.height * b.height) / 100) + 3,
      );
    }
    return canvas;
  } finally {
    source.cleanup();
  }
}
export default function RedactPdf({ source }: { source: File }) {
  const [doc, open] = useState<PDFDocumentProxy>();
  const [page, go] = useState(1);
  const [masks, set] = useState<Record<number, Box[]>>({});
  const [box, edit] = useState<Box>({ x: 5, y: 5, width: 45, height: 8 });
  const [reviewed, check] = useState<number[]>([]);
  const [note, say] = useState("Opening local preview…");
  const [ready, show] = useState(0);
  const [saving, save] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    let dispose = () => {};
    async function load() {
      const pdf = await import("pdfjs-dist");
      const data = await source.arrayBuffer();
      abort.signal.throwIfAborted();
      const port = new Worker("/pdf.worker.min.mjs", {
        type: "module",
      });
      const worker = pdf.PDFWorker.create({ port });
      const task = pdf.getDocument({ data, worker, useWorkerFetch: false, disableFontFace: true });
      dispose = () => {
        void task.destroy().finally(() => {
          worker.destroy();
          port.terminate();
        });
      };
      const file = await task.promise;
      if (file.numPages > 30) throw Error();
      if (!abort.signal.aborted) open(file);
    }
    void load().catch(() => {
      if (!abort.signal.aborted)
        say("Could not open the preview. Use an unlocked PDF with up to 30 pages.");
    });
    return () => {
      abort.abort();
      stop.current?.abort();
      dispose();
    };
  }, [source]);
  useEffect(() => {
    if (!doc) return;
    let active = true;
    const node = preview.current;
    void draw(doc, page, masks[page] ?? [])
      .then((canvas) => {
        if (!active || !node) return;
        canvas.className = "block w-full";
        canvas.setAttribute("aria-label", "Page " + page + " with applied masks");
        node.replaceChildren(canvas);
        show(page);
        say("");
      })
      .catch(() => {
        if (active) say("Page unavailable. Reopen the document to retry.");
      });
    return () => {
      active = false;
      node?.replaceChildren();
    };
  }, [doc, page, masks]);
  function update(next: Box[]) {
    if (saving) return;
    show(0);
    set({ ...masks, [page]: next });
    check(reviewed.filter((n) => n !== page));
  }
  async function download() {
    if (!doc || reviewed.length !== doc.numPages || saving) return;
    const abort = new AbortController();
    stop.current = abort;
    save(true);
    try {
      const { jsPDF } = await import("jspdf");
      let out: InstanceType<typeof jsPDF> | undefined;
      for (let n = 1; n <= doc.numPages; n++) {
        abort.signal.throwIfAborted();
        say("Flattening page " + n + " of " + doc.numPages);
        const canvas = await draw(doc, n, masks[n] ?? []);
        const { width: w, height: h } = canvas;
        const orientation = w > h ? "landscape" : "portrait";
        if (!out) out = new jsPDF({ orientation, unit: "pt", format: [w, h] });
        else out.addPage([w, h], orientation);
        out.addImage(canvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, w, h, "sheet" + n);
        canvas.width = canvas.height = 0;
      }
      abort.signal.throwIfAborted();
      out?.save("masked-quote.pdf");
      say("Check the downloaded copy before sharing it.");
    } catch {
      say(abort.signal.aborted ? "Export cancelled." : "Export failed. Try a smaller document.");
    } finally {
      save(false);
    }
  }
  const valid =
    box.width > 0 &&
    box.height > 0 &&
    box.x >= 0 &&
    box.y >= 0 &&
    box.x + box.width <= 100 &&
    box.y + box.height <= 100;
  const boxes = masks[page] ?? [];
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const pct = (x: number) => Math.max(0, Math.min(100, Math.round(x * 1000) / 10));
    return { x: pct((e.clientX - r.left) / r.width), y: pct((e.clientY - r.top) / r.height) };
  };
  return (
    <section className="space-y-3 py-3 text-body" aria-label="Redact PDF">
      <p>
        Cover private details on every page. Only solid black boxes are exported. The outlined area
        is a draft. The original file and imported amounts stay unchanged.
      </p>
      <p role="status">{note}</p>
      {doc && (
        <fieldset className="min-w-0 space-y-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              className={button}
              disabled={page === 1}
              aria-disabled={saving || undefined}
              onClick={() => {
                if (saving) return;
                show(0);
                go(page - 1);
              }}
            >
              Previous
            </button>
            Page {page} of {doc.numPages}
            <button
              type="button"
              className={button}
              disabled={page === doc.numPages}
              aria-disabled={saving || undefined}
              onClick={() => {
                if (saving) return;
                show(0);
                go(page + 1);
              }}
            >
              Next
            </button>
          </div>
          <div
            className="relative touch-none cursor-crosshair"
            onPointerDown={(e) => {
              if (saving || ready !== page) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current = point(e);
            }}
            onPointerMove={(e) => {
              const a = start.current;
              if (!a || saving) return;
              const b = point(e);
              edit({
                x: Math.min(a.x, b.x),
                y: Math.min(a.y, b.y),
                width: Math.abs(a.x - b.x),
                height: Math.abs(a.y - b.y),
              });
            }}
            onLostPointerCapture={() => {
              start.current = null;
            }}
          >
            <div ref={preview} />
            {ready === page && valid && (
              <div
                className="pointer-events-none absolute border-2 border-dashed border-accent bg-accent/15"
                style={{
                  left: box.x + "%",
                  top: box.y + "%",
                  width: box.width + "%",
                  height: box.height + "%",
                }}
              />
            )}
          </div>
          <p>Drag on the page or adjust the area as a percentage of the page.</p>
          <div className="grid grid-cols-2 gap-2">
            {(["x", "y", "width", "height"] as const).map((k, i) => (
              <label key={k}>
                {["Left", "Top", "Width", "Height"][i]} %
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  readOnly={saving}
                  className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2"
                  value={Number.isFinite(box[k]) ? Number(box[k].toFixed(1)) : ""}
                  onChange={(e) => edit({ ...box, [k]: e.target.valueAsNumber })}
                />
              </label>
            ))}
          </div>
          {!valid && <p role="alert">Choose an area inside the page.</p>}
          <button
            type="button"
            className={button}
            disabled={!valid || ready !== page}
            aria-disabled={saving || undefined}
            onClick={() => update([...boxes, box])}
          >
            Apply black box
          </button>
          <button
            type="button"
            className={button}
            disabled={!boxes.length || ready !== page}
            aria-disabled={saving || undefined}
            onClick={() => update(boxes.slice(0, -1))}
          >
            Undo last box
          </button>
          <label className="flex min-h-11 items-center gap-2">
            <Checkbox
              disabled={ready !== page || saving}
              checked={reviewed.includes(page)}
              onCheckedChange={(checked) =>
                check(checked ? [...reviewed, page] : reviewed.filter((n) => n !== page))
              }
            />
            I checked this page, {reviewed.length} of {doc.numPages}
          </label>
          {doc.numPages > 1 && boxes.length > 0 && (
            <details>
              <summary className={button}>Reuse these masks</summary>
              <p>
                Copy this page’s boxes to another page at the same relative positions. Review each
                changed page again.
              </p>
              <div className="flex flex-wrap">
                {Array.from({ length: doc.numPages }, (_, i) => i + 1)
                  .filter((n) => n !== page)
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={button}
                      aria-disabled={saving || undefined}
                      onClick={() => {
                        if (saving) return;
                        set({ ...masks, [n]: [...(masks[n] ?? []), ...boxes] });
                        check(reviewed.filter((p) => p !== n));
                        show(0);
                        go(n);
                      }}
                    >
                      Copy to page {n}
                    </button>
                  ))}
              </div>
            </details>
          )}
          <p>The copy contains page images only. Text search and screen reader support are lost.</p>
          <button
            type="button"
            className={button}
            disabled={
              reviewed.length !== doc.numPages || !Object.values(masks).some((a) => a.length)
            }
            aria-disabled={saving || undefined}
            aria-busy={saving || undefined}
            onClick={() => {
              if (!saving) void download();
            }}
          >
            Download flattened PDF
          </button>
        </fieldset>
      )}
      {saving && (
        <button type="button" className={button} onClick={() => stop.current?.abort()}>
          Cancel export
        </button>
      )}
    </section>
  );
}
