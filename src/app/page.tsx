"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useChat } from "@ai-sdk/react";
import Link from "next/link";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ShieldCheck, WarningCircle, X } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { AssistantReply } from "@/components/AssistantReply";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { IntentBar } from "@/components/IntentBar";
import { LockQuoteModal } from "@/components/LockQuoteModal";
import { QuoteProvider, type LockEvidence, type LockedQuote } from "@/components/quote-context";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { ProfilePanel } from "@/components/ProfilePanel";
import { DEFAULT_PROFILE, composeIntent, type Profile } from "@/lib/profile";
import { friendlyError } from "@/lib/errors";

const CHAT_KEY = "clearcompare.chat";
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Stands in for the id for the one render before the browser has one. */
const CHAT_PLACEHOLDER = "pending";

/**
 * One tab holds one chat, so a reload can reconnect to the run it was watching. The id
 * travels in the request body and the resume query string, so it stays a safe token, and
 * it is only ever minted in the browser. During the prerender the page has no chat yet.
 */
function ensureChatId(): string {
  try {
    const saved = window.sessionStorage.getItem(CHAT_KEY);
    if (saved && SAFE_ID.test(saved)) return saved;
  } catch {
    // Private mode can refuse storage; the run below still works for this page view.
  }

  const id = crypto.randomUUID().replace(/-/g, "");
  try {
    window.sessionStorage.setItem(CHAT_KEY, id);
  } catch {
    // Nothing to do: the id in memory is enough for this tab.
  }
  return id;
}

function messagesKey(chatId: string): string {
  return `clearcompare.messages.${chatId}`;
}

function readMessages(chatId: string): UIMessage[] {
  try {
    const raw = window.sessionStorage.getItem(messagesKey(chatId));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? (parsed as UIMessage[]) : [];
  } catch {
    return [];
  }
}

function saveMessages(chatId: string, messages: UIMessage[]): void {
  try {
    window.sessionStorage.setItem(messagesKey(chatId), JSON.stringify(messages));
  } catch {
    // A full or refused store only costs the restored transcript, not the run itself.
  }
}

const transport = new DefaultChatTransport({
  api: "/api/generate-ui",
  prepareSendMessagesRequest: ({ id, messages }) => ({ body: { id, messages } }),
  prepareReconnectToStreamRequest: ({ id }) => ({
    api: `/api/generate-ui/resume?id=${encodeURIComponent(id)}`,
  }),
});

const NO_SUBSCRIBE = () => () => {};

export default function Home() {
  // The chat id lives in the tab, so it is read as an external store rather than minted in
  // render: the server snapshot is empty, the first client render matches it, and the real
  // id arrives as a store change.
  const chatId = useSyncExternalStore(NO_SUBSCRIBE, ensureChatId, () => null);

  // The transcript lives in this tab. Reading it as the initial messages of the real chat
  // keeps the server HTML and the first client render identical; the run resumes from the
  // journal, and this only has to restore the turns that already finished.
  const initialMessages = useMemo(() => (chatId ? readMessages(chatId) : []), [chatId]);
  const { messages, sendMessage, status, error, clearError, regenerate } = useChat({
    id: chatId ?? CHAT_PLACEHOLDER,
    messages: initialMessages,
    transport,
    resume: true,
  });
  const [quote, setQuote] = useState<LockedQuote | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [retrying, setRetrying] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const shouldScroll = useRef(false);

  // The header settles into a slimmer bar once the page moves, so the content gets the room.
  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 10;
      setScrolled((current) => (current === next ? current : next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // A half-streamed reply must never be saved as though it were the whole answer, so the
  // transcript is only written between turns.
  useEffect(() => {
    if (!chatId || status === "streaming" || status === "error") return;
    saveMessages(chatId, messages);
  }, [chatId, messages, status]);

  const busy = status === "submitted" || status === "streaming";

  // Locking is the decision this app exists to measure: time from evidence to decision.
  // The pause is a server round trip, so a figure the rate table does not back is refused
  // here and stays refused no matter what the page sends.
  const openQuote = useCallback(
    async (candidate: LockedQuote, evidence?: LockEvidence) => {
      const turnId =
        evidence?.kind === "turn"
          ? evidence.turnId
          : evidence?.kind === "live"
            ? (evidence.turnId ?? undefined)
            : undefined;

      try {
        const response = await fetch("/api/decision", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "propose",
            chatId: chatId ?? CHAT_PLACEHOLDER,
            turnId,
            quote: {
              productId: candidate.productId,
              category: candidate.category,
              provider: candidate.provider,
              name: candidate.name,
              monthlyZar: candidate.monthlyZar,
            },
            live:
              evidence?.kind === "live"
                ? { category: evidence.category, inputs: evidence.inputs }
                : undefined,
          }),
        });
        const payload = (await response.json().catch(() => null)) as
          | { decisionId?: unknown; quote?: unknown; error?: unknown }
          | null;

        if (!response.ok || typeof payload?.decisionId !== "string") {
          setLockError(
            typeof payload?.error === "string"
              ? payload.error
              : "The server did not approve this lock, so nothing was recorded.",
          );
          return;
        }

        const canonical = (payload.quote ?? {}) as Partial<LockedQuote>;
        setLockError(null);
        setQuote({
          productId: candidate.productId,
          category: candidate.category,
          provider: typeof canonical.provider === "string" ? canonical.provider : candidate.provider,
          name: typeof canonical.name === "string" ? canonical.name : candidate.name,
          monthlyZar:
            typeof canonical.monthlyZar === "number" ? canonical.monthlyZar : candidate.monthlyZar,
          decisionId: payload.decisionId,
        });
      } catch {
        setLockError("The server could not be reached, so nothing was locked.");
      }
    },
    [chatId],
  );
  const closeQuote = useCallback(() => setQuote(null), []);

  // The composer is pinned to the bottom, so this only needs to move focus there.
  const start = useCallback(() => {
    document.getElementById("intent")?.focus();
  }, []);

  // Sending from the top of a long page should reveal the answer instead of leaving the
  // user to discover that the conversation continued below the fold.
  const submitIntent = useCallback(
    (text: string) => {
      shouldScroll.current = true;
      void sendMessage({ text: composeIntent(text, profile) });
    },
    [profile, sendMessage],
  );

  useEffect(() => {
    if (!shouldScroll.current) return;
    const frame = requestAnimationFrame(() => {
      const turns = document.querySelectorAll<HTMLElement>("[data-user-turn]");
      const latest = turns[turns.length - 1];
      if (latest) {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        latest.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      }
      shouldScroll.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [messages]);

  // Re-runs the last turn instead of asking the user to retype their intent.
  const retry = useCallback(async () => {
    setRetrying(true);
    try {
      clearError();
      await regenerate();
    } catch {
      // A second failure comes back through `error`, so the panel simply returns.
    } finally {
      setRetrying(false);
    }
  }, [clearError, regenerate]);

  return (
    <MotionConfig reducedMotion="user">
      <QuoteProvider onOpen={openQuote}>
        <a className="skip-link" href="#main">
          Skip to the comparison
        </a>
        <div className="flex min-h-dvh flex-col text-ink">
          <header
            className={`sticky top-0 z-30 border-b backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-300 ease-ui ${
              scrolled
                ? "border-ink/15 bg-canvas/88 shadow-[0_14px_34px_-32px_rgb(23_22_15/0.5)]"
                : "border-ink/10 bg-canvas/70"
            }`}
          >
            <div
              className={`mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 transition-[padding] duration-300 ease-ui sm:px-6 ${
                scrolled ? "py-2.5" : "py-3.5"
              }`}
            >
              <Link
                href="/"
                aria-label="ClearCompare SA home"
                className="group/brand flex items-center gap-2.5 rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                <span
                  aria-hidden
                  className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-[9px] bg-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(23_22_15/0.25)]"
                >
                  <span className="flex flex-col gap-[3px]">
                    <span className="brand-mark-line block h-px w-3 rounded-full bg-on-accent/85" />
                    <span className="brand-mark-line block h-px w-4 rounded-full bg-on-accent/85" />
                    <span className="brand-mark-line block h-px w-2.5 rounded-full bg-on-accent/85" />
                  </span>
                  <span className="absolute bottom-1.5 right-1.5 size-1 rounded-full bg-on-accent/80" />
                </span>
                <span className="flex items-baseline gap-2">
                  <span className="font-serif text-heading tracking-[-0.01em] text-ink">ClearCompare</span>
                  <span className="eyebrow rounded-[3px] border border-ink/20 px-1 py-0.5 text-ink-subtle">
                    SA
                  </span>
                </span>
              </Link>
              <p className="eyebrow flex items-center gap-1.5 text-ink-subtle">
                <ShieldCheck className="size-3.5 shrink-0 text-accent" aria-hidden />
                <span className="sm:hidden">
                  POPIA<span className="sr-only"> protected</span>
                </span>
                <span className="hidden sm:inline">POPIA protected &middot; zero call-centre spam</span>
              </p>
            </div>
          </header>

          <main
            id="main"
            tabIndex={-1}
            className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 pb-10 pt-8 outline-none sm:px-6 sm:pt-10"
          >
            <div className="flex flex-col gap-3.5 border-b border-ink/10 pb-8">
              <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-subtle">
                <span>Medical aid</span>
                <span className="flex items-center gap-2 before:size-[3.5px] before:shrink-0 before:rounded-full before:bg-ink-subtle/55 before:content-['']">
                  Car cover
                </span>
                <span className="flex items-center gap-2 before:size-[3.5px] before:shrink-0 before:rounded-full before:bg-ink-subtle/55 before:content-['']">
                  Personal credit
                </span>
              </p>
              <h1 className="max-w-[20ch] text-balance font-serif text-display text-ink sm:text-display-lg">
                Every price here has a receipt.
              </h1>
              <p className="max-w-[52ch] text-pretty text-body text-ink-muted">
                Say what you need in one sentence. Each figure arrives with the rate-table row behind it and the catch underneath.
              </p>
            </div>

            <ProfilePanel profile={profile} onChange={setProfile} />

            <section aria-label="Comparison results" className="flex flex-col gap-8">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <motion.div
                    key={m.id}
                    data-user-turn
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="flex scroll-mt-24 flex-col items-end gap-2"
                  >
                    <span className="eyebrow flex items-center gap-1.5 text-ink-subtle">
                      <span className="size-1 rounded-full bg-accent/70" aria-hidden />
                      You asked
                    </span>
                    <p className="max-w-[85%] whitespace-pre-line rounded-card rounded-tr-[4px] border border-line/90 bg-surface px-4 py-3.5 text-pretty text-body text-ink shadow-card">
                      {m.parts.map((p) => (p.type === "text" ? p.text : "")).join("")}
                    </p>
                  </motion.div>
                ) : (
                  <AssistantReply
                    key={m.id}
                    message={m}
                    streaming={status === "streaming" && i === messages.length - 1}
                    profile={profile}
                  />
                ),
              )}
              {messages.length === 0 && !error && <EmptyState onStart={start} />}
              {status === "submitted" && <ResultSkeleton />}
              {error && <ErrorState message={friendlyError(error)} onRetry={retry} retrying={retrying} />}
            </section>
          </main>

          <div className="sticky bottom-0 z-20 border-t border-ink/10 bg-canvas/88 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-composer backdrop-blur-md sm:px-6">
            <div className="mx-auto w-full max-w-4xl">
              <AnimatePresence initial={false}>
                {lockError && (
                  <motion.div
                    key="lock-error"
                    role="alert"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="mb-2 flex items-start gap-2 rounded-control border border-warn/35 bg-warn/10 px-3 py-2 text-meta text-ink"
                  >
                    <WarningCircle className="mt-px size-4 shrink-0 text-warn" aria-hidden />
                    <span className="flex-1 text-pretty">{lockError}</span>
                    <button
                      type="button"
                      onClick={() => setLockError(null)}
                      aria-label="Dismiss lock message"
                      className="-mr-1 grid size-6 shrink-0 place-items-center rounded-[4px] text-ink-subtle transition-colors duration-150 ease-ui hover:bg-warn/20 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
              <IntentBar
                busy={busy}
                streaming={status === "streaming"}
                showStarters={messages.length === 0}
                onSubmit={submitIntent}
              />
            </div>
          </div>
        </div>
        <AnimatePresence>
          {quote && <LockQuoteModal key={quote.productId} quote={quote} onClose={closeQuote} />}
        </AnimatePresence>
      </QuoteProvider>
    </MotionConfig>
  );
}
