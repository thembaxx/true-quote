// Only labelled amounts are candidates. Never send document text to the chat.
export function quoteAmounts(text: string) {
  const matches = new Map<string, { label: string; amount: string }>();
  const labels =
    /\b(monthly (?:premium|payment|contribution|instalment|repayment|fee)|premium per month|instalment per month|excess|initiation fee|monthly service fee|gp co-payment)\b[\s:;,"-]*(?:ZAR|R)\s*((?:\d{1,3}(?:[ ,\u00a0]\d{3})+|\d+)(?:[.,]\d{2})?)(?![\d.,])/gi;
  for (const match of text.matchAll(labels)) {
    const amount = match[2].replace(/[, ](?=\d{3}(?:\D|$))|\u00a0/g, "").replace(",", ".");
    if (Number(amount) > 100_000_000) continue;
    const label = match[1].toLowerCase();
    matches.set(label + amount, { label, amount });
    if (matches.size >= 30) break;
  }
  return [...matches.values()];
}

export async function readQuoteFile(file: File) {
  if (file.size > 5 * 1024 * 1024)
    throw Error("Choose a file under 5 MB or enter the amounts below.");
  if (/\.(txt|csv)$/i.test(file.name)) return quoteAmounts(await file.text());
  if (!/\.pdf$/i.test(file.name)) throw Error("Choose a PDF, TXT or CSV file.");
  const pdf = await import("pdfjs-dist");
  const data = await file.arrayBuffer();
  const port = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), {
    type: "module",
  });
  const worker = pdf.PDFWorker.create({ port });
  const task = pdf.getDocument({ data, worker, useWorkerFetch: false, disableFontFace: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > 30) throw Error("Too many pages");
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
      page.cleanup();
    }
    return quoteAmounts(pages.join("\n"));
  } finally {
    await task.destroy().finally(() => {
      worker.destroy();
      port.terminate();
    });
  }
}
