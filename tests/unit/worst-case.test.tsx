// @vitest-environment jsdom
// Worst-case data through the cards and documents: hundred-character names,
// billion-rand figures, emoji, and long unbroken words must render without
// truncation of the material text (the catch, the price) or a crash.
// jsdom has no layout engine, so pixel overflow stays with the browser
// visual audit; this eval pins data completeness in the DOM and documents.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { inflateSync } from "node:zlib";

import { AnnualCostCard } from "@/components/cards/AnnualCostCard";
import { MedicalAidCard } from "@/components/cards/MedicalAidCard";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { StreamingScope } from "@/components/streaming-context";
import { formatZar } from "@/lib/engine/money";
import { buildQuoteScheduleDoc } from "@/lib/quote-pdf";
import { buildShareText } from "@/lib/quote-text";

const PROVIDER = "A Very Long Mutual Medical Scheme Administrator Holdings (Pty) Ltd";
const NAME = "Comprehensive Hospital Network Plus Saver Executive Royal Prestige Plan";
const CATCH =
  "No day-to-day benefit whatsoever: every GP visit, specialist visit, medicine run and scan is paid in full by you, and every hospital admission outside the designated network attracts the full penalty co-payment plus eighty percent of the scheme rate.";
const BIG = 999_999_999.99;

function pdfText(buffer: Buffer) {
  const raw = buffer.toString("latin1");
  const chunks = [];
  let index = 0;
  while (true) {
    const start = raw.indexOf("stream", index);
    if (start === -1) break;
    const end = raw.indexOf("endstream", start);
    if (end === -1) break;
    let bodyStart = start + 6;
    if (raw[bodyStart] === "\r") bodyStart += 1;
    if (raw[bodyStart] === "\n") bodyStart += 1;
    const body = buffer.subarray(bodyStart, end);
    try {
      chunks.push(inflateSync(body).toString("latin1"));
    } catch {
      chunks.push(body.toString("latin1"));
    }
    index = end + 9;
  }
  const strings = [];
  for (const match of chunks.join("\n").matchAll(/\((?:\\.|[^()\\])*\)\s*Tj/g)) {
    strings.push(
      match[0]
        .replace(/\)\s*Tj$/, "")
        .slice(1)
        .replace(/\\([()\\])/g, "$1"),
    );
  }
  return strings.join("\n").replace(/\s+/g, " ");
}

afterEach(() => {
  cleanup();
});

describe("worst-case data", () => {
  it("medical card keeps the full catch, names and billion-rand figure in the DOM", () => {
    const { container } = render(
      <StreamingScope streaming={false}>
        <SectionGrid title="Medical aid options" columns={1}>
          <MedicalAidCard
            productId="worst-plan"
            category="medical"
            provider={PROVIDER}
            name={NAME}
            monthlyZar={BIG}
            finePrintCatch={CATCH}
            rank={1}
          />
        </SectionGrid>
      </StreamingScope>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain(PROVIDER);
    expect(text).toContain(NAME);
    expect(text).toContain(CATCH);
    expect(text).toContain(formatZar(BIG));
  });

  it("annual card keeps the full catch and annual figure in the DOM", () => {
    const { container } = render(
      <StreamingScope streaming={false}>
        <SectionGrid title="Cost of a year" columns={1}>
          <AnnualCostCard
            productId="worst-plan"
            category="medical"
            provider={PROVIDER}
            name={NAME}
            monthlyPremiumZar={BIG}
            annualPremiumZar={BIG * 12}
            annualShortfallZar={123_456_789}
            annualTotalZar={BIG * 12 + 123_456_789}
            finePrintCatch={CATCH}
            rank={1}
          />
        </SectionGrid>
      </StreamingScope>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain(CATCH);
    expect(text).toContain(formatZar(BIG * 12 + 123_456_789));
  });

  it("emoji and unbroken long words render without throwing or truncating", () => {
    const longWord = "Supercalifragilisticexpialidocious" + "x".repeat(80);
    const { container } = render(
      <StreamingScope streaming={false}>
        <SectionGrid title="Medical aid options" columns={1}>
          <MedicalAidCard
            productId="worst-emoji"
            category="medical"
            provider={`🚀 ${longWord}`}
            name={`${NAME} 🏥💙`}
            monthlyZar={1}
            finePrintCatch={`${CATCH} ${longWord}`}
            rank={1}
          />
        </SectionGrid>
      </StreamingScope>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain(longWord);
    expect(text).toContain("🏥💙");
    expect(text).toContain(CATCH);
  });

  it("PDF schedule carries the full catch and figure for extreme quotes", async () => {
    const quote = {
      productId: "worst-plan",
      category: "medical" as const,
      provider: PROVIDER,
      name: NAME,
      monthlyZar: BIG,
      decisionId: "worst-decision",
      finePrintCatch: CATCH,
      inputs: { children: 2 },
    };
    const doc = await buildQuoteScheduleDoc({ quote });
    const text = pdfText(Buffer.from(doc.output("arraybuffer")));
    expect(text).toContain(CATCH);
    expect(text).toContain("999 999 999.99");
  });

  it("share text leads with the full catch even at extreme values", () => {
    const quote = {
      productId: "worst-plan",
      category: "medical" as const,
      provider: PROVIDER,
      name: NAME,
      monthlyZar: BIG,
      decisionId: "worst-decision",
      finePrintCatch: CATCH,
      inputs: { children: 2 },
    };
    const framed = buildShareText({ quote });
    // Rejoin the framed/wrapped lines the way the quote-text checks do.
    const text = framed
      .split("\n")
      .map((line) => line.replace(/^\| /, "").replace(/ \|$/, ""))
      .join(" ")
      .replace(/\s+/g, " ");
    expect(text.indexOf(CATCH)).toBeGreaterThan(-1);
    // formatZar groups with non-breaking spaces; normalised text uses plain ones.
    expect(text.indexOf(CATCH)).toBeLessThan(text.indexOf(formatZar(BIG).replace(/\s+/g, " ")));
    expect(text).not.toContain("worst-decision");
  });
});
