"use client";

import type { ReactNode } from "react";

import {
  elementsOf,
  Graph,
  GraphBody,
  GraphProse,
  hasHost,
  isHost,
  textOf,
  type GraphFrame,
} from "@/components/ui/graph-frame";
import { toneClass, type GraphPalette } from "@/lib/graph-motion";
import { cn } from "@/lib/utils";

type FaqEntry = {
  question: string;
  /** Markdown. */
  answer?: ReactNode;
  /** The question to read first. Bold in Markdown. */
  accent?: boolean;
};

type FaqProps = {
  /** Default `faq`. */
  title?: string;
  /** Data form. Or `### Question` headings, each followed by the answer. */
  entries?: FaqEntry[];
  children?: ReactNode;
  palette?: GraphPalette;
  corner?: string;
  frame?: GraphFrame;
  className?: string;
};

const HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"];

function entriesOf(children: ReactNode): FaqEntry[] {
  const entries: { question: string; answer: ReactNode[]; accent: boolean }[] = [];

  for (const element of elementsOf(children)) {
    if (isHost(element, HEADINGS)) {
      const content = (element.props as { children?: ReactNode }).children;
      entries.push({
        question: textOf(content).trim(),
        answer: [],
        accent: hasHost(content, ["strong", "b"]),
      });
      continue;
    }
    entries.at(-1)?.answer.push(element);
  }

  return entries.map((entry) => ({
    ...entry,
    answer: entry.answer.length > 0 ? entry.answer : undefined,
  }));
}

/**
 * Questions and answers. Markdown:
 *
 * ```mdx
 * <Faq>
 *
 * ### Is this an npm package?
 *
 * No. The CLI copies the source into your repo.
 *
 * ### Does it need MDX?
 *
 * No. Comark reads `::graph-*` blocks from plain `.md`.
 *
 * </Faq>
 * ```
 */
function Faq({
  title = "faq",
  entries: entriesProp,
  children,
  palette,
  corner,
  frame,
  className,
}: FaqProps) {
  const entries = entriesProp ?? entriesOf(children);

  return (
    <Graph className={className} corner={corner} frame={frame} title={title}>
      <GraphBody>
        <ol role="list" className="divide-y divide-line">
          {entries.map((entry) => {
            const tone = entry.accent ? toneClass(palette, "primary") : "text-foreground";

            return (
              <li className="py-5 first:pt-0" key={entry.question}>
                <div className="flex flex-col gap-2">
                  <h3 className={cn("text-pretty text-title-3 font-semibold", tone)}>
                    {entry.question}
                  </h3>
                  {entry.answer ? (
                    <GraphProse className="text-body text-ink-muted">{entry.answer}</GraphProse>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </GraphBody>
    </Graph>
  );
}

export { Faq };
export type { FaqEntry, FaqProps };
