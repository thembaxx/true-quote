"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useChat } from "@ai-sdk/react";
import Link from "next/link";
import { DefaultChatTransport, type UIMessage } from "ai";
import { buildSpecFromParts } from "@json-render/react";
import { ArrowUpRight, Plus, WarningCircle, X } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { AssistantReply } from "@/components/AssistantReply";
import { Brand, Tru } from "@/components/brand";
import { ComparisonSummaryBar } from "@/components/ComparisonSummaryBar";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { IntentBar } from "@/components/IntentBar";
import { LockQuoteModal } from "@/components/LockQuoteModal";
import { QuoteProvider, type LockEvidence, type LockedQuote } from "@/components/quote-context";
import { UnderwritingAuditFeed } from "@/components/UnderwritingAuditFeed";
import { hasTunableInput } from "@/components/live/LiveTuner";
import { ProfilePanel } from "@/components/ProfilePanel";
import { DEFAULT_PROFILE, composeIntent, type Profile } from "@/lib/profile";
import { friendlyError } from "@/lib/errors";
import { keepMoneyTogether } from "@/lib/keep-money";
import { readTurnSummary } from "@/lib/turn-summary";
import { specIsCheckable, verifySpec } from "@/lib/verify/grounding";

const CHAT_KEY = "truequote.chat";
const LEGACY_CHAT_KEY = "clearcompare.chat";
const PENDING_PROMPT_KEY = "truequote.pending";
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Captured before the landing query is stripped, then consumed by the first-send effect. */
let landingPrompt: string | null = null;

/** Stands in for the id for the one render before the browser has one. */
const CHAT_PLACEHOLDER = "pending";

/**
 * One tab holds one chat, so a reload can reconnect to the run it was watching. The id
 * travels in the request body and the resume query string, so it stays a safe token, and
 * it is only ever minted in the browser. During the prerender the page has no chat yet.
 */
function ensureChatId(): string {
  // A prompt from the landing page always starts a clean comparison, even if this tab
  // still has yesterday's chat. The query is removed immediately so a refresh cannot
  // silently submit the same question twice.
  let prompt: string | null = null;
  try {
    prompt = new URLSearchParams(window.location.search).get("q")?.trim() || null;
  } catch {
    prompt = null;
  }

  if (prompt) {
    landingPrompt = prompt.slice(0, 600);
    try {
      window.sessionStorage.setItem(PENDING_PROMPT_KEY, landingPrompt);
    } catch {
      // The module variable still carries the prompt for this page view.
    }
    const id = crypto.randomUUID().replace(/-/g, "");
    try {
      window.sessionStorage.setItem(CHAT_KEY, id);
    } catch {
      // Nothing to do: the id in memory is enough for this tab.
    }
    window.history.replaceState(null, "", "/quote");
    return id;
  }

  try {
    const saved = window.sessionStorage.getItem(CHAT_KEY) ?? window.sessionStorage.getItem(LEGACY_CHAT_KEY);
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
  return `truequote.messages.${chatId}`;
}

function readMessages(chatId: string): UIMessage[] {
  try {
    const raw =
      window.sessionStorage.getItem(messagesKey(chatId)) ??
      window.sessionStorage.getItem(`clearcompare.messages.${chatId}`);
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

  // The annual view is chrome, not model output, so it is derived from the latest turn's
  // tool results and only shown once that turn's cards pass the same check as the cards.
  // A failed or half-streamed turn keeps the previous schedule off screen.
  const annualSummary = useMemo(() => {
    if (status !== "ready") return null;
    const latest = [...messages].reverse().find((message) => message.role === "assistant");
    if (!latest) return null;

    const spec = buildSpecFromParts(latest.parts);
    if (!spec || !specIsCheckable(spec)) return null;
    const report = verifySpec(spec, latest.parts);
    if (!report.ok || report.figures === 0) return null;

    return readTurnSummary(latest);
  }, [messages, status]);

  const liveAvailable = useMemo(() => {
    if (status !== "ready") return false;
    const latest = [...messages].reverse().find((message) => message.role === "assistant");
    return latest ? hasTunableInput(latest) : false;
  }, [messages, status]);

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
          finePrintCatch: candidate.finePrintCatch,
          inputs: candidate.inputs,
          riskLabel: candidate.riskLabel,
          riskZar: candidate.riskZar,
        });
      } catch {
        setLockError("The server could not be reached, so nothing was locked.");
      }
    },
    [chatId],
  );
  const closeQuote = useCallback(() => setQuote(null), []);

  const newComparison = useCallback(() => {
    try {
      window.sessionStorage.removeItem(CHAT_KEY);
      window.sessionStorage.removeItem(LEGACY_CHAT_KEY);
      window.sessionStorage.removeItem(PENDING_PROMPT_KEY);
    } catch {
      // A refused store still gets a clean page on the redirect below.
    }
    window.location.replace("/quote");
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

  // A question chosen on the landing page goes straight into the comparison. The guard is
  // set before sending, so Strict Mode and a re-render cannot submit it twice.
  const autoSent = useRef(false);
  useEffect(() => {
    if (!chatId || autoSent.current) return;

    let prompt = landingPrompt;
    try {
      const query = new URLSearchParams(window.location.search).get("q")?.trim();
      prompt = window.sessionStorage.getItem(PENDING_PROMPT_KEY) ?? query ?? prompt;
      if (query) window.history.replaceState(null, "", "/quote");
    } catch {
      // The module variable is enough.
    }
    if (!prompt) return;

    autoSent.current = true;
    landingPrompt = null;
    try {
      window.sessionStorage.removeItem(PENDING_PROMPT_KEY);
    } catch {
      // Nothing else to clear.
    }
    shouldScroll.current = true;
    void sendMessage({ text: composeIntent(prompt, profile) });
  }, [chatId, profile, sendMessage]);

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
            className={`sticky top-0 z-30 border-b backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300 ease-ui ${
              scrolled
                ? "border-line bg-canvas/92 shadow-[0_12px_30px_-30px_rgb(23_22_15/0.35)]"
                : "border-transparent bg-canvas/75"
            }`}
          >
            <div
              className={`mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 transition-[padding] duration-300 ease-ui sm:px-6 ${
                scrolled ? "py-2.5" : "py-3"
              }`}
            >
              <Link
                href="/"
                aria-label="True Quote home"
                className="group/brand flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                <Brand />
              </Link>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="mr-1 hidden items-center gap-1.5 text-caption text-ink-muted md:inline-flex">
                  <span aria-hidden className="size-1.5 rounded-full bg-verify" />
                  2025 rate tables
                </span>
                <button
                  type="button"
                  onClick={newComparison}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-control font-semibold text-ink transition-[border-color,background-color] duration-150 ease-ui hover:border-ink/25 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <Plus aria-hidden className="size-3.5" weight="bold" />
                  <span className="hidden sm:inline">New comparison</span>
                  <span className="sm:hidden">New</span>
                </button>
                <Link
                  href="/"
                  className="hidden min-h-11 items-center gap-1.5 rounded-full px-3 text-control font-medium text-ink-muted transition-colors duration-150 hover:text-ink md:inline-flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Back to site
                  <ArrowUpRight aria-hidden className="size-3.5" />
                </Link>
              </div>
            </div>
          </header>

          <main
            id="main"
            tabIndex={-1}
            className={`mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-6 outline-none sm:px-6 sm:pt-8 ${
              messages.length === 0
                ? "pb-12 sm:pb-16 xl:justify-center xl:pb-20"
                : annualSummary
                  ? "pb-60 sm:pb-64"
                  : "pb-32 sm:pb-36"
            }`}
          >
            {messages.length === 0 ? (
              <div className="flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-3">
                  <span className="eyebrow flex items-center gap-1.5 text-ink-subtle">
                    <span aria-hidden className="size-1.5 rounded-full bg-verify" />
                    Quote desk · South Africa
                  </span>
                  <span className="font-mono text-caption text-ink-subtle">
                    2025 tables · no broker
                  </span>
                </div>

                <div className="mt-10 flex flex-col items-center text-center sm:mt-14">
                  <div className="relative">
                    <span
                      aria-hidden
                      className="absolute inset-x-4 bottom-2 top-4 -z-10 rounded-full bg-accent/10 blur-2xl"
                    />
                    <Tru className="size-16 sm:size-20" bob />
                  </div>
                  <p className="mt-4 text-meta text-ink-muted">Hi, I&apos;m Tru — your quote agent.</p>
                  <h1 className="mt-2 max-w-[20ch] text-balance text-[clamp(2.35rem,5.6vw,3.25rem)] font-semibold leading-[0.98] tracking-[-0.055em] text-ink">
                    What are we{" "}
                    <span className="block sm:inline">comparing?</span>
                  </h1>
                  <p className="mt-3 max-w-[520px] text-pretty text-body text-ink-muted">
                    One sentence is enough. I&apos;ll bring the rate tables, the catch and the receipt.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-muted">
                    <Tru className="size-9" />
                  </span>
                  <div>
                    <p className="eyebrow text-ink-subtle">Tru</p>
                    <h1 className="mt-1 text-[1.35rem] font-semibold tracking-[-0.03em] text-ink">
                      Your comparison
                    </h1>
                  </div>
                </div>
                <div className="flex w-full items-center gap-3 sm:w-auto">
                  <span className="hidden text-caption text-ink-muted lg:inline">2025 indicative rates</span>
                  <div className="w-full sm:w-[330px]">
                    <ProfilePanel profile={profile} onChange={setProfile} />
                  </div>
                </div>
              </div>
            )}

            {messages.length === 0 && (
              <div className="mx-auto mt-4 w-full max-w-[900px] sm:mt-6">
                <EmptyState onPick={submitIntent} />
              </div>
            )}

            <section aria-label="Comparison results" className="mt-7 flex flex-col gap-8">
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
                    <p className="max-w-[82%] whitespace-pre-line rounded-[1.25rem] rounded-tr-md bg-accent px-4 py-3 text-pretty text-body text-white shadow-[0_1px_2px_rgb(22_21_15/0.08)]">
                      {keepMoneyTogether(
                        m.parts.map((p) => (p.type === "text" ? p.text : "")).join(""),
                      )}
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.26, ease: "easeOut" }}
                    className="flex items-start gap-3"
                  >
                    <span
                      aria-hidden
                      className="mt-1 hidden size-8 shrink-0 place-items-center rounded-full border border-line bg-surface sm:grid"
                    >
                      <Tru className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <AssistantReply
                        message={m}
                        streaming={status === "streaming" && i === messages.length - 1}
                        profile={profile}
                      />
                    </div>
                  </motion.div>
                ),
              )}
              {status === "submitted" && <UnderwritingAuditFeed message={null} />}
              {error && <ErrorState message={friendlyError(error)} onRetry={retry} retrying={retrying} />}
            </section>
          </main>

          <div className="sticky bottom-0 z-20 border-t border-line/80 bg-canvas px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              {annualSummary && (
                <ComparisonSummaryBar summary={annualSummary} live={liveAvailable} />
              )}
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
                showStarters={false}
                onSubmit={submitIntent}
              />
              <p className="mt-2 text-center text-caption text-ink-subtle">
                Prepared from indicative 2025 rate tables. Final terms need underwriting; credit needs an NCA affordability assessment.
              </p>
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
