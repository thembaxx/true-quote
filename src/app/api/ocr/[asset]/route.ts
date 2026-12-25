import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function GET(_request: Request, { params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params;
  const file =
    asset === "worker.js"
      ? "tesseract.js/dist/worker.min.js"
      : asset === "core.js"
        ? "tesseract.js-core/tesseract-core-lstm.wasm.js"
        : asset === "eng.traineddata.gz"
          ? "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"
          : null;
  if (!file) return new Response(null, { status: 404 });
  let data: Buffer;
  try {
    data = await readFile(join(process.cwd(), "node_modules", file));
  } catch {
    return new Response(null, { status: 404 });
  }
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": asset.endsWith(".gz") ? "application/gzip" : "text/javascript",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
