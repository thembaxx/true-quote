"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ShieldCheck } from "@phosphor-icons/react";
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
        <div className="flex min-h-dvh flex-col bg-canvas text-ink">
          <header className="sticky top-0 z-30 border-b border-ink/15 bg-canvas/90 backdrop-blur-sm">
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
              <p className="flex items-baseline gap-2">
                <span className="font-serif text-heading text-ink">ClearCompare</span>
                <span className="eyebrow border border-ink/25 px-1 py-0.5 text-ink-subtle">SA</span>
              </p>
              <p className="eyebrow flex items-center gap-1.5 text-ink-subtle">
                <ShieldCheck className="size-3.5 shrink-0 text-accent" aria-hidden />
                POPIA protected &middot; zero call-centre spam
              </p>
            </div>
          </header>

          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pb-6 pt-6 sm:px-6">
            <div className="flex flex-col gap-3 border-b border-ink/15 pb-6">
              <p className="eyebrow text-ink-subtle">Medical aid &middot; Car cover &middot; Personal credit</p>
              <h1 className="max-w-[22ch] text-balance font-serif text-display text-ink sm:text-display-lg">
                Every price here has a receipt.
              </h1>
              <p className="max-w-[50ch] text-body text-ink-muted">
                Say what you need in one sentence. Each figure arrives with the rate-table row behind it and the catch underneath.
              </p>
            </div>

            <ProfilePanel profile={profile} onChange={setProfile} />

            <section aria-label="Comparison results" className="flex flex-col gap-8">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="flex flex-col items-end gap-1.5"
                  >
                    <span className="eyebrow text-ink-subtle">You asked</span>
                    <p className="max-w-[85%] border-l-2 border-accent/50 bg-surface px-4 py-3 text-body text-ink shadow-card">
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
              {lockError && (
                <p role="alert" className="rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-body text-ink">
                  {lockError}
                </p>
              )}
            </section>
          </main>

          <div className="sticky bottom-0 border-t border-ink/15 bg-canvas/95 px-4 pb-4 pt-3 backdrop-blur-sm sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              <IntentBar
                busy={busy}
                streaming={status === "streaming"}
                onSubmit={(text) => sendMessage({ text: composeIntent(text, profile) })}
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
