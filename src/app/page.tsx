"use client";

import { useCallback, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { ShieldCheck } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { AssistantReply } from "@/components/AssistantReply";
import { IntentBar } from "@/components/IntentBar";
import { LockQuoteModal } from "@/components/LockQuoteModal";
import { QuoteProvider, type LockedQuote } from "@/components/quote-context";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { ProfilePanel } from "@/components/ProfilePanel";
import { DEFAULT_PROFILE, composeIntent, type Profile } from "@/lib/profile";
import { friendlyError } from "@/lib/errors";

const transport = new DefaultChatTransport({ api: "/api/generate-ui" });

export default function Home() {
  const { messages, sendMessage, status, error } = useChat({ transport });
  const [quote, setQuote] = useState<LockedQuote | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);

  const busy = status === "submitted" || status === "streaming";
  const openQuote = useCallback((q: LockedQuote) => setQuote(q), []);
  const closeQuote = useCallback(() => setQuote(null), []);

  return (
    <MotionConfig reducedMotion="user">
      <QuoteProvider onOpen={openQuote}>
        <div className="flex min-h-dvh flex-col bg-canvas text-ink">
          <header className="sticky top-0 z-30 border-b border-line bg-canvas">
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
              <p className="flex items-center gap-2 text-sm font-semibold tracking-tight text-ink">
                <span
                  aria-hidden
                  className="grid size-6 place-items-center rounded-md bg-accent text-xs font-bold text-on-accent"
                >
                  C
                </span>
                ClearCompare SA
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <ShieldCheck className="size-4 text-accent" aria-hidden />
                POPIA Protected &bull; Zero Call-Center Spam
              </p>
            </div>
          </header>

          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pb-6 pt-6 sm:px-6">
            <div className="flex flex-col gap-2">
              <h1 className="text-[28px] font-semibold leading-[1.15] tracking-tight text-balance text-ink sm:text-[34px]">
                Compare medical aid, insurance and loans side by side.
              </h1>
              <p className="max-w-[46ch] text-sm leading-relaxed text-ink-muted">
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
                    className="ml-auto max-w-[85%] rounded-2xl bg-muted px-4 py-3 text-sm text-ink"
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
              {status === "submitted" && <ResultSkeleton />}
              {error && (
                <p role="alert" className="rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm text-warn">
                  {friendlyError(error)}
                </p>
              )}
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
