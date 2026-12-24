"use client";

/**
 * Adapted from EasyUI's AI Response (easyui.site) and re-themed for QuoteDesk.
 * The markdown parser, safe link handling and compound API are kept; colour,
 * spacing, radius, icon size and motion are mapped to this app's tokens.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowClockwise,
  ArrowSquareOut,
  CaretDown,
  Check,
  Copy,
  ThumbsDown,
  ThumbsUp,
  WarningCircle,
  Wrench,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease, press, spring } from "@/lib/motion";
import { parseReplyBlocks, stripReplyBlocks, type ReplyBlockPart } from "@/lib/reply-blocks";

/* -------------------------------------------------------------------------- */
/*  AIResponse — a streaming-ready AI message: markdown, code, sources, tools, */
/*  actions. One file, deps: react 19, framer-motion, tailwindcss.            */
/*  No lucide, no lib/utils, no design-system tokens.                          */
/*                                                                             */
/*  SECURITY: model output is untrusted. Every link (markdown links AND       */
/*  source URLs) goes through safeHref(): only http, https and mailto (and     */
/*  same-site relative paths) are ever rendered as links. javascript:, data:,  */
/*  vbscript:, file:, blob:, obfuscated variants (java\tscript:) and URLs with */
/*  embedded credentials are blocked and shown as plain text.                  */
/* -------------------------------------------------------------------------- */

/* ========================================================================== */
/*  Security                                                                  */
/* ========================================================================== */

const ALLOWED_PROTOCOLS = ["http:", "https:", "mailto:"];
const RELATIVE_BASE = "https://relative.invalid";

/**
 * Returns a safe href, or null if the URL must not become a link.
 * Uses the same URL parser the browser uses, so obfuscation tricks
 * (case, tabs/newlines, leading spaces, backslashes) can't slip through.
 */
export function safeHref(
  raw: string | null | undefined,
  allowed: string[] = ALLOWED_PROTOCOLS,
): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value || /[\u0000-\u001f\u007f]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value, RELATIVE_BASE);
  } catch {
    return null;
  }

  // Relative reference: "/docs", "./x", "#section", "?q=1"
  if (url.origin === RELATIVE_BASE) return value;

  if (!allowed.includes(url.protocol)) return null;
  if (url.username || url.password) return null; // https://trusted.com@evil.com tricks
  return url.href; // normalized, never the raw string
}

function hostOf(href: string): string {
  try {
    const u = new URL(href, RELATIVE_BASE);
    if (u.origin === RELATIVE_BASE) return "";
    if (u.protocol === "mailto:") return "email";
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const isExternal = (href: string) => {
  try {
    return new URL(href, RELATIVE_BASE).origin !== RELATIVE_BASE;
  } catch {
    return false;
  }
};

/* ========================================================================== */
/*  Types + context                                                           */
/* ========================================================================== */

export type AIResponseStatus =
  | "idle"
  | "generating"
  | "streaming"
  | "complete"
  | "error"
  | "cancelled";

export interface AIResponseSource {
  id: string | number;
  title: string;
  url?: string;
  snippet?: string;
  sourceType?: "doc" | "github" | "web" | "api" | string;
}

export interface AIResponseContextValue {
  content: string;
  status: AIResponseStatus;
  modelName?: string;
  sources: AIResponseSource[];
  copied: boolean;
  copyContent: () => void;
  onRegenerate?: () => void;
  onFeedback?: (type: "like" | "dislike") => void;
  feedback?: "like" | "dislike" | null;
}

const AIResponseContext = createContext<AIResponseContextValue | null>(null);

export function useAIResponseContext() {
  const ctx = useContext(AIResponseContext);
  if (!ctx) throw new Error("AIResponse compound components must be used within <AIResponse>");
  return ctx;
}

/* ========================================================================== */
/*  Small utilities                                                           */
/* ========================================================================== */

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(async (text: string) => {
    if (await copyText(text)) {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    }
  }, []);
  return { copied, copy };
}

/* Icons are Phosphor only (the app's one icon set); no inline SVG icon paths. */

/* ---------------------------------- Styles --------------------------------- */

const muted = "text-ink-muted";
const hair = "ring-1 ring-line";
const wash = "bg-muted/60";
const focus = "outline-none focus-visible:ring-2 focus-visible:ring-accent/50";
const iconBtn = `grid h-11 min-w-11 place-items-center rounded-control text-ink-muted transition-[color,background-color,transform] duration-micro ease-ui active:scale-[0.97] [-webkit-tap-highlight-color:transparent] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink ${focus}`;

/* ========================================================================== */
/*  Markdown (small, streaming-friendly, never touches innerHTML)             */
/* ========================================================================== */

type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; lang: string; code: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "quote"; text: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "hr" };

const RE = {
  fence: /^\s*```(.*)$/,
  heading: /^(#{1,4})\s+(.*)$/,
  ul: /^\s*[-*+]\s+(.*)$/,
  ol: /^\s*\d+[.)]\s+(.*)$/,
  quote: /^\s*>\s?(.*)$/,
  hr: /^\s*([-*_])(\s*\1){2,}\s*$/,
  tableDiv: /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/,
};

const splitRow = (l: string) =>
  l
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((s) => s.trim());

function parseMarkdown(raw: string): Block[] {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;

  const startsBlock = (idx: number) => {
    const l = lines[idx];
    return (
      RE.fence.test(l) ||
      RE.heading.test(l) ||
      RE.hr.test(l) ||
      RE.ul.test(l) ||
      RE.ol.test(l) ||
      RE.quote.test(l) ||
      (l.includes("|") && idx + 1 < lines.length && RE.tableDiv.test(lines[idx + 1]))
    );
  };

  while (i < lines.length) {
    const line = lines[i];

    const fence = line.match(RE.fence);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !RE.fence.test(lines[i])) code.push(lines[i++]);
      i++; // closing fence (may be missing while streaming)
      out.push({ type: "code", lang: fence[1].trim() || "text", code: code.join("\n") });
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && RE.tableDiv.test(lines[i + 1])) {
      const headers = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim())
        rows.push(splitRow(lines[i++]));
      out.push({ type: "table", headers, rows });
      continue;
    }

    const h = line.match(RE.heading);
    if (h) {
      out.push({ type: "heading", level: h[1].length as 1 | 2 | 3 | 4, text: h[2] });
      i++;
      continue;
    }

    if (RE.hr.test(line)) {
      out.push({ type: "hr" });
      i++;
      continue;
    }

    if (RE.quote.test(line)) {
      const q: string[] = [];
      while (i < lines.length && RE.quote.test(lines[i])) q.push(lines[i++].match(RE.quote)![1]);
      out.push({ type: "quote", text: q.join(" ") });
      continue;
    }

    const isUl = RE.ul.test(line);
    if (isUl || RE.ol.test(line)) {
      const re = isUl ? RE.ul : RE.ol;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) items.push(lines[i++].match(re)![1]);
      out.push({ type: "list", ordered: !isUl, items });
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !(para.length && startsBlock(i)))
      para.push(lines[i++]);
    out.push({ type: "paragraph", text: para.join(" ") });
  }
  return out;
}

const INLINE =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|\[[^\]\n]+\]\([^)\s]+(?:\s+"[^"]*")?\))/g;

function Link({ href, children }: { href: string | undefined; children: React.ReactNode }) {
  const safe = safeHref(href);
  if (!safe) {
    // Unsafe or unparseable → plain text, never a link
    return (
      <span
        className="underline decoration-dotted decoration-line-strong underline-offset-4"
        title="Link blocked for your safety"
      >
        {children}
      </span>
    );
  }
  const external = isExternal(safe);
  const host = hostOf(safe);
  return (
    <a
      href={safe}
      title={host ? `${host}: ${safe}` : safe}
      {...(external
        ? {
            target: "_blank",
            rel: "noopener noreferrer nofollow ugc",
            referrerPolicy: "no-referrer" as const,
          }
        : {})}
      className={`inline-flex items-baseline gap-0.5 break-words font-medium text-ink underline decoration-line-strong underline-offset-[3px] transition-[text-decoration-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:decoration-current ${focus} rounded-mini`}
    >
      {children}
      {external && (
        <ArrowSquareOut
          aria-hidden
          weight="bold"
          className="h-[0.7em] w-[0.7em] translate-y-[0.05em] self-center text-ink-subtle"
        />
      )}
    </a>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  // A fresh regex per call: renderInline recurses, and a shared /g regex would
  // have its lastIndex clobbered by the nested call (infinite loop).
  const re = new RegExp(INLINE.source, "g");
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const t = m[0];
    const k = m.index;
    if (t.startsWith("`")) {
      nodes.push(
        <code
          key={k}
          className={`rounded-control px-1.5 py-0.5 font-mono text-caption text-ink ${wash} ${hair}`}
        >
          {t.slice(1, -1)}
        </code>,
      );
    } else if (t.startsWith("**")) {
      nodes.push(
        <strong key={k} className="font-semibold text-ink ">
          {renderInline(t.slice(2, -2))}
        </strong>,
      );
    } else if (t.startsWith("*")) {
      nodes.push(<em key={k}>{renderInline(t.slice(1, -1))}</em>);
    } else {
      const parts = t.match(/^\[([^\]]+)\]\(([^)\s]+)/);
      if (parts)
        nodes.push(
          <Link key={k} href={parts[2]}>
            {renderInline(parts[1])}
          </Link>,
        );
    }
    last = re.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function Caret() {
  const reduce = useReducedMotion();
  return (
    <span
      aria-hidden
      className={`ml-1 inline-block size-2 rounded-full bg-accent ${reduce ? "opacity-70" : "caret-blink"}`}
    />
  );
}

/* ========================================================================== */
/*  CodeBlock                                                                 */
/* ========================================================================== */

export interface CodeBlockProps {
  language?: string;
  code: string;
  filename?: string;
  className?: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  language = "text",
  code,
  filename,
  className,
}) => {
  const { copied, copy } = useCopy();
  const reduceMotion = useReducedMotion();
  // Copy -> Copied crossfades under a 2px blur mask (opacity only when
  // reduced motion is preferred), so icon and label morph as one surface.
  const blur = reduceMotion ? "blur(0px)" : "blur(2px)";
  return (
    <figure className={cx("my-4 overflow-hidden rounded-card", wash, hair, className)}>
      <figcaption className="flex min-h-11 items-center justify-between pl-3.5 pr-1.5">
        <span className={`truncate font-mono text-caption ${muted}`}>{filename || language}</span>
        <motion.button
          type="button"
          onClick={() => copy(code)}
          whileTap={press}
          transition={spring.snappy}
          aria-label={copied ? "Code copied" : "Copy code"}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-caption text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink ${focus}`}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={copied ? "copied" : "copy"}
              initial={{ opacity: 0, filter: blur }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: blur }}
              transition={{ duration: duration.micro, ease: ease.out }}
              className="inline-flex items-center gap-1.5"
            >
              {copied ? (
                <Check aria-hidden weight="bold" className="h-3 w-3 text-verify" />
              ) : (
                <Copy aria-hidden className="h-3 w-3" />
              )}
              <span className={copied ? "text-verify" : ""}>{copied ? "Copied" : "Copy"}</span>
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </figcaption>
      <pre
        tabIndex={0}
        aria-label={`${filename || language} code`}
        className="overflow-x-auto px-3.5 pb-3.5 pt-0.5 font-mono text-caption leading-relaxed text-ink outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-line-strong "
      >
        <code>{code}</code>
      </pre>
    </figure>
  );
};

/* ========================================================================== */
/*  Header                                                                    */
/* ========================================================================== */

export interface AIResponseHeaderProps {
  title?: string;
  modelBadge?: string;
  timestamp?: string;
  icon?: React.ReactNode;
  className?: string;
}

export const AIResponseHeader: React.FC<AIResponseHeaderProps> = ({
  title = "Assistant",
  modelBadge,
  timestamp,
  icon,
  className,
}) => {
  const { status, modelName } = useAIResponseContext();
  const badge = modelBadge || modelName;

  return (
    <header className={cx("flex items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon}
        <span className="truncate text-footnote font-medium text-ink">{title}</span>
        {badge && <span className={`truncate text-caption ${muted}`}>{badge}</span>}
      </div>

      <div
        className={`flex shrink-0 items-center gap-3 text-caption ${muted}`}
        role="status"
        aria-live="polite"
      >
        {status === "streaming" && <span className="flex items-center">Streaming</span>}
        {status === "generating" && <span className="flex items-center">Thinking</span>}
        {status === "cancelled" && <span>Stopped</span>}
        {timestamp && <span className="hidden tabular-nums sm:inline">{timestamp}</span>}
      </div>
    </header>
  );
};

/* ========================================================================== */
/*  Content                                                                   */
/* ========================================================================== */

export interface AIResponseContentProps {
  className?: string;
  /** Optional renderer for inline `quotedesk` / `qblock` directive fences. */
  renderBlock?: (part: ReplyBlockPart) => React.ReactNode;
}

export const AIResponseContent: React.FC<AIResponseContentProps> = ({
  className,
  renderBlock,
}) => {
  const { content, status, onRegenerate } = useAIResponseContext();
  const streaming = status === "streaming";
  const parts = useMemo(
    () => (renderBlock ? parseReplyBlocks(content, streaming) : null),
    [content, renderBlock, streaming],
  );
  const blocks = useMemo(() => (parts ? [] : parseMarkdown(content)), [content, parts]);

  if (status === "generating" && !content) {
    return (
      <div className="space-y-2.5 py-5" role="status" aria-label="Generating response">
        {["w-3/4", "w-11/12", "w-1/2"].map((w, i) => (
          <div key={i} className={`h-2.5 bg-muted ${w}`} />
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        role="alert"
        className={`my-5 flex items-start gap-3 rounded-card bg-warn/5 px-5 py-4 ring-1 ring-warn/20`}
      >
        <WarningCircle aria-hidden weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
        <div className="min-w-0 flex-1 text-footnote">
          <p className="font-medium text-ink">Couldn’t finish this response</p>
          <p className={`mt-0.5 break-words ${muted}`}>
            {content || "The connection dropped or the model timed out."}
          </p>
          {onRegenerate && (
            <motion.button
              type="button"
              onClick={onRegenerate}
              whileTap={press}
              transition={spring.snappy}
              className={`mt-2 inline-flex min-h-11 items-center rounded-control px-1 text-footnote font-medium text-ink underline decoration-line-strong underline-offset-4  ${focus}`}
            >
              Try again
            </motion.button>
          )}
        </div>
      </div>
    );
  }

  if (!content) {
    return <p className={`py-8 text-center text-footnote ${muted}`}>Ready when you are.</p>;
  }

  if (parts && renderBlock) {
    const lastPartIdx = parts.length - 1;
    return (
      <div
        aria-live={streaming ? "polite" : "off"}
        aria-busy={streaming}
        className={cx("reply-prose max-w-wide wrap-anywhere text-body text-ink", className)}
      >
        {parts.map((part, pIdx) => {
          if (part.kind === "block") {
            return <React.Fragment key={part.id}>{renderBlock(part)}</React.Fragment>;
          }
          const segmentBlocks = parseMarkdown(part.text);
          const isFinalPart = pIdx === lastPartIdx;
          const segmentLast = segmentBlocks.length - 1;
          return (
            <React.Fragment key={`m${pIdx}`}>
              {segmentBlocks.map((b, idx) => {
                const key = `m${pIdx}-${idx}-${b.type}`;
                const caret = streaming && isFinalPart && idx === segmentLast ? <Caret /> : null;
                const wrap = (node: React.ReactNode) => <div key={key}>{node}</div>;
                switch (b.type) {
                  case "heading": {
                    const size = {
                      1: "text-title-2",
                      2: "text-title-3",
                      3: "text-callout",
                      4: "text-callout",
                    }[b.level];
                    const Heading = `h${Math.min(b.level + 2, 6)}` as "h3" | "h4" | "h5" | "h6";
                    return wrap(
                      <Heading
                        className={`${size} text-balance font-sans font-semibold tracking-tight text-ink`}
                      >
                        {renderInline(b.text)}
                        {caret}
                      </Heading>,
                    );
                  }
                  case "paragraph":
                    return wrap(
                      <p className="break-words">
                        {renderInline(b.text)}
                        {caret}
                      </p>,
                    );
                  case "code":
                    return wrap(<CodeBlock language={b.lang} code={b.code} />);
                  case "list": {
                    const Tag = b.ordered ? "ol" : "ul";
                    return wrap(
                      <Tag
                        className={cx(
                          "space-y-2 pl-5 marker:font-medium marker:text-ink-subtle",
                          b.ordered ? "list-decimal marker:tabular-nums" : "list-disc",
                        )}
                      >
                        {b.items.map((it, j) => (
                          <li key={j} className="break-words pl-1">
                            {renderInline(it)}
                            {caret && j === b.items.length - 1 ? caret : null}
                          </li>
                        ))}
                      </Tag>,
                    );
                  }
                  case "quote":
                    return wrap(
                      <blockquote className="whitespace-pre-wrap wrap-anywhere text-ink-muted">
                        {renderInline(b.text)}
                        {caret}
                      </blockquote>,
                    );
                  case "hr":
                    return wrap(<hr className="border-line" />);
                  case "table":
                    return wrap(
                      <div className={`overflow-x-auto rounded-card ${hair}`}>
                        <table className="w-full min-w-[320px] border-collapse text-left text-callout tabular-nums">
                          <thead>
                            <tr className={`${wash} text-caption font-medium ${muted}`}>
                              {b.headers.map((h, j) => (
                                <th key={j} scope="col" className="px-3.5 py-2.5 font-medium">
                                  {renderInline(h)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {b.rows.map((row, r) => (
                              <tr key={r}>
                                {row.map((cell, c) => (
                                  <td key={c} className="px-3.5 py-2.5 text-ink">
                                    {renderInline(cell)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>,
                    );
                }
              })}
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  const lastIdx = blocks.length - 1;
  const caretAt = (idx: number) => streaming && idx === lastIdx;

  return (
    <div
      aria-live={streaming ? "polite" : "off"}
      aria-busy={streaming}
      className={cx("reply-prose max-w-wide wrap-anywhere text-body text-ink", className)}
    >
      {blocks.map((b, idx) => {
        const key = `${idx}-${b.type}`;
        const caret = caretAt(idx) ? <Caret /> : null;
        const wrap = (node: React.ReactNode) => <div key={key}>{node}</div>;

        switch (b.type) {
          case "heading": {
            const size = {
              1: "text-title-2",
              2: "text-title-3",
              3: "text-callout",
              4: "text-callout",
            }[b.level];
            // Markdown level 1 is the turn's first heading: h3 under the desk
            // h1 and section h2s, deepening from there.
            const Heading = `h${Math.min(b.level + 2, 6)}` as "h3" | "h4" | "h5" | "h6";
            return wrap(
              <Heading
                className={`${size} text-balance font-sans font-semibold tracking-tight text-ink`}
              >
                {renderInline(b.text)}
                {caret}
              </Heading>,
            );
          }
          case "paragraph":
            return wrap(
              <p className="break-words">
                {renderInline(b.text)}
                {caret}
              </p>,
            );
          case "code":
            return wrap(<CodeBlock language={b.lang} code={b.code} />);
          case "list": {
            const Tag = b.ordered ? "ol" : "ul";
            return wrap(
              <Tag
                className={cx(
                  "space-y-2 pl-5 marker:font-medium marker:text-ink-subtle",
                  b.ordered ? "list-decimal marker:tabular-nums" : "list-disc",
                )}
              >
                {b.items.map((it, j) => (
                  <li key={j} className="break-words pl-1">
                    {renderInline(it)}
                    {caret && j === b.items.length - 1 ? caret : null}
                  </li>
                ))}
              </Tag>,
            );
          }
          case "quote":
            return wrap(
              <blockquote className="whitespace-pre-wrap wrap-anywhere text-ink-muted">
                {renderInline(b.text)}
                {caret}
              </blockquote>,
            );
          case "hr":
            return wrap(<hr className="border-line" />);
          case "table":
            return wrap(
              <div className={`overflow-x-auto rounded-card ${hair}`}>
                <table className="w-full min-w-[320px] border-collapse text-left text-callout tabular-nums">
                  <thead>
                    <tr className={`${wash} text-caption font-medium ${muted}`}>
                      {b.headers.map((h, j) => (
                        <th key={j} scope="col" className="px-3.5 py-2.5 font-medium">
                          {renderInline(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c} className="px-3.5 py-2.5 text-ink">
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>,
            );
        }
      })}
      {streaming &&
        blocks[lastIdx]?.type !== undefined &&
        ["code", "table", "hr"].includes(blocks[lastIdx].type) && <Caret />}
    </div>
  );
};

/* ========================================================================== */
/*  Sources                                                                   */
/* ========================================================================== */

export interface AIResponseSourcesProps {
  sources?: AIResponseSource[];
  title?: string;
  defaultExpanded?: boolean;
  className?: string;
}

export const AIResponseSources: React.FC<AIResponseSourcesProps> = ({
  sources: propSources,
  title = "Sources",
  defaultExpanded = false,
  className,
}) => {
  const { sources: ctx } = useAIResponseContext();
  const sources = propSources ?? ctx;
  const [open, setOpen] = useState(defaultExpanded);
  if (!sources?.length) return null;

  return (
    <div className={cx("pt-2", className)}>
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        whileTap={press}
        transition={spring.snappy}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-control pr-2 text-caption text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink ${focus}`}
      >
        <CaretDown
          aria-hidden
          className={cx(
            "h-3.5 w-3.5 transition-transform duration-short ease-ui",
            open && "rotate-180",
          )}
        />
        {title}
        <span className="tabular-nums text-ink-subtle">{sources.length}</span>
      </motion.button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: duration.short, ease: ease.out }}
          >
            {sources.map((s, i) => {
              const href = safeHref(s.url);
              const host = href ? hostOf(href) : "";
              const inner = (
                <>
                  <span className="mt-px w-4 shrink-0 text-right text-caption tabular-nums text-ink-subtle">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate text-footnote font-medium text-ink">{s.title}</span>
                      {host && (
                        <span className="shrink-0 text-caption text-ink-subtle">{host}</span>
                      )}
                    </span>
                    {s.snippet && (
                      <span className={`mt-0.5 line-clamp-1 block text-caption ${muted}`}>
                        {s.snippet}
                      </span>
                    )}
                  </span>
                  {href && isExternal(href) && (
                    <ArrowSquareOut
                      aria-hidden
                      className="mt-0.5 h-3 w-3 shrink-0 text-ink-subtle"
                    />
                  )}
                </>
              );
              const row = "flex min-h-11 items-start gap-3 rounded-card px-2.5 py-2";
              return (
                <li key={s.id ?? i}>
                  {href ? (
                    <a
                      href={href}
                      title={href}
                      {...(isExternal(href)
                        ? {
                            target: "_blank",
                            rel: "noopener noreferrer nofollow ugc",
                            referrerPolicy: "no-referrer" as const,
                          }
                        : {})}
                      className={`${row} transition-[color,background-color,transform] duration-micro ease-ui active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/60 ${focus}`}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div className={row} title={s.url ? "Link blocked for your safety" : undefined}>
                      {inner}
                    </div>
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ========================================================================== */
/*  Tools summary                                                             */
/* ========================================================================== */

export interface AIResponseToolsSummaryProps {
  toolCount: number;
  tools?: Array<{ name: string; status?: "success" | "running" | "error"; duration?: string }>;
  onToggleDetails?: () => void;
  className?: string;
}

const DOT = { success: "bg-verify", running: "bg-warn", error: "bg-warn" } as const;

export const AIResponseToolsSummary: React.FC<AIResponseToolsSummaryProps> = ({
  toolCount,
  tools = [],
  onToggleDetails,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  if (toolCount <= 0) return null;

  return (
    <div className={cx("pt-1", className)}>
      <motion.button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          onToggleDetails?.();
        }}
        whileTap={press}
        transition={spring.snappy}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-muted/60 pl-3 pr-2.5 text-caption text-ink-muted ${hair} transition-[color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink ${focus}`}
      >
        <Wrench aria-hidden className="h-3 w-3" />
        Used {toolCount} {toolCount === 1 ? "tool" : "tools"}
        <CaretDown
          aria-hidden
          className={cx(
            "h-3 w-3 transition-transform duration-short ease-ui",
            open && "rotate-180",
          )}
        />
      </motion.button>

      <AnimatePresence initial={false}>
        {open && tools.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: duration.short, ease: ease.out }}
          >
            {tools.map((t, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-3 px-1 py-1.5 text-footnote"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <motion.span
                    aria-hidden
                    className={cx("h-1.5 w-1.5 shrink-0 rounded-full", DOT[t.status ?? "success"])}
                    animate={
                      (t.status ?? "success") === "running" && !reduce
                        ? { opacity: [1, 0.4, 1] }
                        : { opacity: 1 }
                    }
                    transition={
                      (t.status ?? "success") === "running" && !reduce
                        ? { repeat: Infinity, duration: 1.4, ease: ease.inOut }
                        : undefined
                    }
                  />
                  <span className="truncate font-mono text-ink">{t.name}</span>
                  <span className="sr-only">{t.status ?? "success"}</span>
                </span>
                {t.duration && (
                  <span className="shrink-0 tabular-nums text-ink-subtle">{t.duration}</span>
                )}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ========================================================================== */
/*  Actions                                                                   */
/* ========================================================================== */

export interface AIResponseActionsProps {
  className?: string;
}

export const AIResponseActions: React.FC<AIResponseActionsProps> = ({ className }) => {
  const { copied, copyContent, onRegenerate, onFeedback, feedback, status } =
    useAIResponseContext();
  const busy = status === "streaming" || status === "generating";

  return (
    <div className={cx("-ml-2 flex items-center gap-0.5", className)}>
      <motion.button
        type="button"
        onClick={copyContent}
        whileTap={press}
        transition={spring.snappy}
        className={iconBtn}
        aria-label={copied ? "Response copied" : "Copy response"}
        title={copied ? "Copied" : "Copy"}
      >
        {copied ? (
          <span className="flex items-center gap-1 text-caption font-medium text-ink">
            <Check aria-hidden weight="bold" className="h-[15px] w-[15px] text-verify" />
            Copied
          </span>
        ) : (
          <Copy aria-hidden className="h-[15px] w-[15px]" />
        )}
      </motion.button>

      {onRegenerate && (
        <motion.button
          type="button"
          onClick={onRegenerate}
          disabled={busy}
          whileTap={!busy ? press : undefined}
          transition={spring.snappy}
          className={`${iconBtn} disabled:pointer-events-none disabled:opacity-30`}
          aria-label="Regenerate response"
          title="Regenerate"
        >
          <ArrowClockwise aria-hidden className={cx("h-[15px] w-[15px]", busy && "animate-spin")} />
        </motion.button>
      )}

      {onFeedback && (
        <>
          <span className="mx-1 h-4 w-px bg-line-strong" aria-hidden />

          <motion.button
            type="button"
            onClick={() => onFeedback?.("like")}
            whileTap={press}
            transition={spring.snappy}
            aria-pressed={feedback === "like"}
            aria-label="Good response"
            title="Good response"
            className={cx(iconBtn, feedback === "like" && "bg-muted text-ink")}
          >
            <ThumbsUp aria-hidden className="h-[15px] w-[15px]" />
          </motion.button>
          <motion.button
            type="button"
            onClick={() => onFeedback?.("dislike")}
            whileTap={press}
            transition={spring.snappy}
            aria-pressed={feedback === "dislike"}
            aria-label="Poor response"
            title="Poor response"
            className={cx(iconBtn, feedback === "dislike" && "bg-muted text-ink")}
          >
            <ThumbsDown aria-hidden className="h-[15px] w-[15px]" />
          </motion.button>
        </>
      )}
    </div>
  );
};

/* ========================================================================== */
/*  Root                                                                      */
/* ========================================================================== */

export interface AIResponseProps {
  /** Markdown text. Safe to stream into: unfinished code fences and lists render fine */
  content?: string;
  status?: AIResponseStatus;
  modelName?: string;
  sources?: AIResponseSource[];
  onRegenerate?: () => void;
  onFeedback?: (type: "like" | "dislike") => void;
  className?: string;
  /** Custom composition using the compound parts. Defaults to header + content + sources + actions */
  children?: React.ReactNode;
}

export const AIResponse: React.FC<AIResponseProps> = ({
  content = "",
  status = "complete",
  modelName = "",
  sources = [],
  onRegenerate,
  onFeedback,
  className,
  children,
}) => {
  const { copied, copy } = useCopy();
  const [feedback, setFeedback] = useState<"like" | "dislike" | null>(null);

  const value: AIResponseContextValue = {
    content,
    status,
    modelName,
    sources,
    copied,
    copyContent: () => void copy(stripReplyBlocks(content)),
    onRegenerate,
    onFeedback: onFeedback
      ? (type) => {
          setFeedback((prev) => (prev === type ? null : type));
          onFeedback(type);
        }
      : undefined,
    feedback,
  };

  return (
    <AIResponseContext.Provider value={value}>
      <article
        aria-label="AI response"
        aria-busy={status === "streaming" || status === "generating"}
        className={cx("w-full text-ink antialiased", className)}
      >
        {children ?? (
          <>
            <AIResponseHeader />
            <AIResponseContent />
            {sources.length > 0 && <AIResponseSources />}
            <AIResponseActions />
          </>
        )}
      </article>
    </AIResponseContext.Provider>
  );
};

export default AIResponse;
