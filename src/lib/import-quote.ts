// Only labelled amounts are candidates. Never send document text to the chat.
export function quoteAmounts(
  text: string,
  record?: (key: string, start: number, match: string) => void,
) {
  const matches = new Map<string, { label: string; amount: string }>();
  const labels =
    /\b((?:monthly )?(?:premium|payment|contribution|instalment|repayment)|monthly fee|premium per month|instalment per month|excess|initiation fee|monthly service fee|service fee|gp co-payment)\b[\s:;,"-]*(?:is\s+|of\s+|at\s+)?(?:ZAR|R)\s*((?:\d{1,3}(?:[ ,\u00a0]\d{3})+|\d+)(?:[.,]\d{2})?)(?!\d|[.,]\d|[ \u00a0]\d{3})/gi;
  for (const match of text.matchAll(labels)) {
    const amount = match[2].replace(/[, ](?=\d{3}(?:\D|$))|\u00a0/g, "").replace(",", ".");
    if (Number(amount) > 100_000_000) continue;
    const label = match[1].toLowerCase();
    record?.(label + amount, match.index, match[0]);
    matches.set(label + amount, { label, amount });
    if (matches.size >= 30) break;
  }
  return [...matches.values()];
}

export type Candidate = {
  occurrences?: number;
  excerpt?: { before: string; match: string; after: string };
  label: string;
  amount: string;
  page: number;
  source: "Scan" | "PDF text" | "File text" | "Pasted text";
};

/**
 * Whether pasted text looks like a quote, policy or statement rather than a
 * normal question. Only labelled amounts count, so a budget in a question
 * ("compare medical aid under R5 000") never triggers the import offer.
 */
export function looksLikeQuoteText(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 40) return false;
  const amounts = quoteAmounts(trimmed);
  if (amounts.length >= 2) return true;
  return (
    amounts.length === 1 &&
    trimmed.length >= 80 &&
    /\b(quote|policy|premium|excess|instalment|repayment|contribution|statement|cover)\b/i.test(
      trimmed,
    )
  );
}

/** Parse pasted quote text locally into labelled amount candidates. */
export function parseQuoteText(text: string): Candidate[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  return pageCandidates(trimmed, 1, "Pasted text");
}
export function pageCandidates(
  text: string,
  page: number,
  source: Candidate["source"],
): Candidate[] {
  const seen = new Map<string, number>();
  const passages = new Map<string, Candidate["excerpt"]>();
  const rows = quoteAmounts(text, (key, start, match) => {
    seen.set(key, (seen.get(key) ?? 0) + 1);
    passages.set(key, {
      before: text.slice(Math.max(0, start - 72), start),
      match,
      after: text.slice(start + match.length, start + match.length + 72),
    });
  });
  return rows.map((row) => ({
    ...row,
    page,
    source,
    occurrences: seen.get(row.label + row.amount),
    excerpt: passages.get(row.label + row.amount),
  }));
}
export async function readQuoteFile(
  file: File,
  progress: (message: string) => void = () => {},
  signal?: AbortSignal,
  allowScan = true,
  capture?: (text: string, page: number) => void,
) {
  if (file.size > 5 * 1024 * 1024)
    throw Error("Choose a file under 5 MB or enter the amounts below.");
  if (/\.(txt|csv)$/i.test(file.name)) {
    const text = await file.text();
    signal?.throwIfAborted();
    capture?.(text, 1);
    return pageCandidates(text, 1, "File text");
  }
  const isImage = /^image\//i.test(file.type) || /\.(png|jpe?g|webp|bmp)$/i.test(file.name);
  if (isImage) {
    if (!allowScan) throw Error("scan-permission");
    progress("Loading the on-device text reader…");
    signal?.throwIfAborted();
    const { createWorker, OEM } = await import("tesseract.js");
    const worker = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: "/api/ocr/worker.js",
      corePath: "/api/ocr/core.js",
      langPath: "/api/ocr",
      workerBlobURL: false,
      cacheMethod: "none",
    });
    const url = URL.createObjectURL(file);
    try {
      signal?.throwIfAborted();
      progress("Reading the photo on this device.");
      const scan = (await worker.recognize(url)).data.text;
      signal?.throwIfAborted();
      capture?.(scan, 1);
      return pageCandidates(scan, 1, "Scan");
    } finally {
      URL.revokeObjectURL(url);
      await worker.terminate();
    }
  }
  if (!/\.pdf$/i.test(file.name)) throw Error("Choose a PDF, TXT, CSV or image file.");
  const pdf = await import("pdfjs-dist");
  const data = await file.arrayBuffer();
  signal?.throwIfAborted();
  const port = new Worker("/pdf.worker.min.mjs", {
    type: "module",
  });
  const worker = pdf.PDFWorker.create({ port });
  const task = pdf.getDocument({ data, worker, useWorkerFetch: false, disableFontFace: true });
  let ocr: import("tesseract.js").Worker | undefined;
  const cancel = () => {
    void ocr?.terminate();
    void task.destroy();
  };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    const doc = await task.promise;
    if (doc.numPages > 30) throw Error("Too many pages");
    const pages: Candidate[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
      capture?.(text, i);
      const found = pageCandidates(text, i, "PDF text");
      pages.push(...found);
      signal?.throwIfAborted();
      // A scan may include a searchable page number or header.
      if (
        !found.length &&
        (text.trim().length < 60 ||
          (await page.getOperatorList()).fnArray.some(
            (op) => op === pdf.OPS.paintImageXObject || op === pdf.OPS.paintInlineImageXObject,
          ))
      ) {
        if (!allowScan) throw Error("scan-permission");
        if (!ocr) {
          progress("Loading the on-device text reader…");
          const { createWorker, OEM } = await import("tesseract.js");
          signal?.throwIfAborted();
          ocr = await createWorker("eng", OEM.LSTM_ONLY, {
            workerPath: "/api/ocr/worker.js",
            corePath: "/api/ocr/core.js",
            langPath: "/api/ocr",
            workerBlobURL: false,
            cacheMethod: "none",
          });
        }
        signal?.throwIfAborted();
        progress("Reading scan · page " + i + " of " + doc.numPages);
        const rect = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: Math.min(3, 2400 / Math.max(rect.width, rect.height)),
        });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        try {
          await page.render({ canvas, viewport }).promise;
          signal?.throwIfAborted();
          const scan = (await ocr.recognize(canvas)).data.text;
          capture?.(scan, i);
          pages.push(...pageCandidates(scan, i, "Scan"));
        } finally {
          canvas.width = canvas.height = 0;
        }
      }
      page.cleanup();
    }
    return pages;
  } finally {
    signal?.removeEventListener("abort", cancel);
    await ocr?.terminate();
    await task.destroy().finally(() => {
      worker.destroy();
      port.terminate();
    });
  }
}
