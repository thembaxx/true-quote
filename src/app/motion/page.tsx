import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { BrandMark } from "@/components/brand";
import { homeExamples, type Examples } from "@/app/home-examples";
import { providerMonogram, providerTileColors, type Rgb } from "@/lib/provider-brand";
import { MotionScene } from "./MotionScene";
import {
  SCENE_DURATION,
  SCENE_FPS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  type MotionSceneData,
} from "./scene";

export const metadata: Metadata = {
  title: "Motion scene",
  description:
    "Render-ready preview of the QuoteDesk medical-aid comparison scene, drawn from explicit timestamps.",
  robots: { index: false, follow: true },
};

function hex([r, g, b]: Rgb) {
  const channel = (value: number) => value.toString(16).padStart(2, "0");
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

type ExampleRow = Examples[number]["rows"][number];

export default function MotionPage() {
  const example = homeExamples().find((item) => item.label === "Medical aid");
  const first = example?.rows[0];
  const second = example?.rows[1];
  if (!example || !first || !second) notFound();

  const toRow = (row: ExampleRow) => {
    const tile = providerTileColors(row.name);
    return {
      name: row.name,
      product: row.product,
      monthly: row.monthly,
      total: row.total,
      risk: row.risk,
      catchText: row.catchText,
      tile: {
        bg: hex(tile.bg),
        fg: hex(tile.fg),
        label: providerMonogram(row.name),
      },
    };
  };

  const data: MotionSceneData = {
    question: example.question,
    inputs: example.inputs,
    note: example.note,
    period: example.period,
    riskLabel: example.risk,
    rows: [toRow(first), toRow(second)],
    differences: {
      monthly: example.differences[0],
      annual: example.differences[1],
    },
    action: `Compare ${example.label.toLowerCase()}`,
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-8 sm:pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:pt-[calc(2.5rem+env(safe-area-inset-top))]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-3 rounded-control text-title-3 font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <BrandMark tile className="size-9" />
            QuoteDesk
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-callout font-medium text-ink-muted hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowLeft aria-hidden className="size-4" weight="bold" />
            Back to home
          </Link>
        </header>

        <div className="max-w-wide">
          <p className="text-footnote font-semibold text-accent">Motion scene</p>
          <h1 className="mt-2 text-title-1 font-semibold text-ink">The catch, brought forward.</h1>
          <p className="mt-3 text-body text-ink-muted">
            A scripted cursor moves a real QuoteDesk medical-aid comparison through Monthly, Annual
            and The catch, then returns to the start so the {SCENE_DURATION}-second loop repeats
            cleanly. Every frame is drawn from its timestamp alone, so seeking and repeated renders
            match.
          </p>
        </div>

        <main>
          <MotionScene data={data} />
        </main>

        <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-title-3 font-semibold text-ink">Render a frame</h2>
          <p className="max-w-wide text-callout text-ink-muted">
            The scene is {SCENE_WIDTH} × {SCENE_HEIGHT} at {SCENE_FPS} fps, with{" "}
            {Math.round(SCENE_DURATION * SCENE_FPS)} frames (0 to{" "}
            {Math.round(SCENE_DURATION * SCENE_FPS) - 1}). Await readiness, then draw any timestamp
            synchronously into the visible canvas or another canvas of any size.
          </p>
          <pre className="overflow-x-auto rounded-control border border-line bg-canvas p-4 font-mono text-footnote leading-relaxed text-ink">
            <code>{`await window.d3Motion.ready;
const frame = window.d3Motion.renderAt(7.4);
// or draw into a separate target at its own size
window.d3Motion.renderAt(7.4, targetCanvas);`}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
