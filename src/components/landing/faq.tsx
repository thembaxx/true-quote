"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const QUESTIONS = [
  {
    question: "Is this a real quote?",
    answer:
      "It is a real comparison of indicative 2025 rates, not a bound policy or a credit offer. Final terms come from the provider after underwriting, a credit check or an affordability assessment. The app labels every figure as indicative and shows the table it came from.",
  },
  {
    question: "What does “checked” actually mean?",
    answer:
      "Every figure is re-derived from the tool result that produced it. If a premium drifts, a fee is omitted or a catch is softened, the card is marked unverified and cannot be locked. The server runs the same check again before it issues a quote reference.",
  },
  {
    question: "Do I have to give my phone number?",
    answer:
      "No. You can compare options and download a summary without one. A callback needs your explicit consent, and it happens once. We don't sell your number to a panel of brokers.",
  },
  {
    question: "Which products can it compare?",
    answer:
      "Medical aid, car cover, building and contents cover, term life, personal loans, and a combined household year. The rate tables cover 13 providers and are clearly labelled as indicative snapshots.",
  },
  {
    question: "Why South Africa?",
    answer:
      "Because the fine print here is specific. Scheme rates, prescribed minimum benefits, network hospitals, excess structures and NCA fee caps all change the answer. A generic comparison engine would miss the parts that decide the cost.",
  },
  {
    question: "What happens when I lock a quote?",
    answer:
      "You get a dated summary with the option, the monthly figure, the catch and the assumptions behind it. Locking does not bind cover or approve credit. It records the exact comparison you saw, so the provider conversation starts from the same page.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();
  const reduce = useReducedMotion();

  return (
    <section id="questions" className="scroll-mt-20 bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.72fr_1.28fr] lg:gap-24">
          <div>
            <h2 className="display-section max-w-[390px] text-ink">Straight answers.</h2>
            <p className="mt-6 max-w-[360px] text-body leading-relaxed text-ink-muted">
              The parts people usually have to ask a broker. If your question is not here, ask Tru
              directly. It will say when it does not know.
            </p>
            <Link
              href="/quote"
              className="group mt-7 inline-flex min-h-11 items-center gap-2 text-control font-semibold text-ink underline decoration-line-strong decoration-1 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
            >
              Ask in the app
              <ArrowUpRight
                className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                weight="bold"
                aria-hidden
              />
            </Link>
          </div>

          <div className="border-t border-line">
            {QUESTIONS.map((item, index) => {
              const isOpen = open === index;
              const buttonId = baseId + "-q-" + index;
              const panelId = baseId + "-a-" + index;

              return (
                <div key={item.question} className="border-b border-line">
                  <h3>
                    <button
                      type="button"
                      id={buttonId}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpen(isOpen ? null : index)}
                      className="group flex w-full items-start justify-between gap-6 py-5 text-left"
                    >
                      <span className="text-[1.05rem] font-semibold tracking-[-0.015em] text-ink transition-colors group-hover:text-accent">
                        {item.question}
                      </span>
                      <span
                        className={
                          "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border transition-[background-color,border-color,color,transform] duration-300 " +
                          (isOpen
                            ? "rotate-45 border-accent/45 bg-accent-soft text-accent"
                            : "border-line text-ink-muted group-hover:border-ink/25 group-hover:text-ink")
                        }
                      >
                        <Plus className="size-3.5" weight="bold" aria-hidden />
                      </span>
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="answer"
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          height: { duration: reduce ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] },
                          opacity: { duration: reduce ? 0 : 0.2 },
                        }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-[620px] pb-6 pr-10 text-body leading-[1.75] text-ink-muted">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
