"use client";

import { useCallback, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { ShieldCheck } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { AssistantReply } from "@/components/AssistantReply";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { IntentBar } from "@/components/IntentBar";
import { LockQuoteModal } from "@/components/LockQuoteModal";
import { QuoteProvider, type LockedQuote } from "@/components/quote-context";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { ProfilePanel } from "@/components/ProfilePanel";
import { DEFAULT_PROFILE, composeIntent, type Profile } from "@/lib/profile";
import { friendlyError } from "@/lib/errors";
import { track } from "@/lib/client-events";
import { readEvidence } from "@/lib/decision";

const transport = new DefaultChatTransport({ api: "/api/generate-ui" });

export default function Home() {
  const { messages, sendMessage, status, error, clearError, regenerate } = useChat({ transport });
  const [quote, setQuote] = useState<LockedQuote | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [retrying, setRetrying] = useState(false);

  const busy = status === "submitted" || status === "streaming";
  // Locking is the decision this app exists to measure: time from evidence to decision.
  const openQuote = useCallback((q: LockedQuote) => {
    const evidence = readEvidence();
    track({
      id: `lock:${q.category}:${q.productId}:${Date.now()}`,
      name: "lock_quote",
      productId: q.productId,
      category: q.category,
      monthlyZar: q.monthlyZar,
      turnId: evidence?.turnId,
      turnOk: evidence?.ok,
      decisionMs: evidence ? Date.now() - evidence.at : undefined,
    });
    setQuote(q);
  }, []);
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
          <header className="sticky top-0 z-30 border-b border-line bg-canvas">
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
              <p className="flex items-center gap-2 text-control font-semibold text-ink">
                <span
                  aria-hidden
                  className="grid size-6 place-items-center rounded-md bg-accent text-caption font-bold text-on-accent"
                >
                  C
                </span>
                ClearCompare SA
              </p>
              <p className="inline-flex items-center gap-1.5 text-caption font-medium text-ink-muted">
                <ShieldCheck className="size-4 text-accent" aria-hidden />
                POPIA Protected &bull; Zero Call-Center Spam
              </p>
            </div>
          </header>

          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pb-6 pt-6 sm:px-6">
            <div className="flex flex-col gap-2.5">
              <h1 className="text-display font-semibold text-balance text-ink sm:text-display-lg">
                Compare medical aid, insurance and loans side by side.
              </h1>
              <p className="max-w-[46ch] text-body text-ink-muted">
                Describe what you need in plain language. Each figure traces back to a rate table.
              </p>
            </div>

            <ProfilePanel profile={profile} onChange={setProfile} />

            <section aria-label="Comparison results" className="flex flex-col gap-8">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <motion.p
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="ml-auto max-w-[85%] rounded-2xl bg-muted px-4 py-3 text-body text-ink"
                  >
                    {m.parts.map((p) => (p.type === "text" ? p.text : "")).join("")}
                  </motion.p>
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
  
          <div className="sticky bottom-0 border-t border-line bg-canvas px-4 pb-4 pt-3 shadow-composer sm:px-6">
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
