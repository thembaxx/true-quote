"use client";
import Link from "next/link";
import { useState } from "react";
import { triggerHaptic } from "@/lib/haptics";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ArrowUpRight } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { Car } from "@phosphor-icons/react/dist/csr/Car";
import { FirstAidKit } from "@phosphor-icons/react/dist/csr/FirstAidKit";
import { Bank } from "@phosphor-icons/react/dist/csr/Bank";
import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import styles from "./home.module.css";

const examples = [
  {
    label: "Medical aid",
    index: "01",
    Icon: FirstAidKit,
    question: "Compare hospital plans for me",
    title: "Hospital co-payments",
    detail: "Some plans charge extra if you use a hospital outside their network.",
    check: "Check whether your nearest hospital is in the network.",
    metric: "Co-payment",
    metricValue: "R0 – R4,200",
    arc: "blue",
  },
  {
    label: "Car cover",
    index: "02",
    Icon: Car,
    question: "Compare car insurance for me",
    title: "Excess on a claim",
    detail: "A lower monthly premium can mean you pay more when you claim.",
    check: "Compare the excess with what you could pay after an accident.",
    metric: "Excess",
    metricValue: "R3,500 – R12,000",
    arc: "amber",
  },
  {
    label: "Personal loans",
    index: "03",
    Icon: Bank,
    question: "Compare personal loans for me",
    title: "Total repayment",
    detail: "A longer term can lower your monthly payment while increasing the total you repay.",
    check: "Check the total including interest, fees and credit life cover.",
    metric: "Total cost",
    metricValue: "Term + rate",
    arc: "blue",
  },
];

export function Preview() {
  const [item, setItem] = useState(examples[0]!);
  return (
    <div className={styles.preview}>
      <div className={styles.options} role="group" aria-label="Example categories">
        {examples.map((example) => (
          <button
            key={example.label}
            type="button"
            aria-pressed={item === example}
            onClick={() => {
              if (item === example) return;
              setItem(example);
              triggerHaptic();
            }}
          >
            <span className={styles.optionTop}>
              <span className={styles.optionIndex}>{example.index}</span>
              <example.Icon aria-hidden weight="duotone" size={26} />
            </span>
            <span className={styles.optionLabel}>{example.label}</span>
            <span className={styles.optionArrow} aria-hidden="true">
              <ArrowUpRight weight="bold" />
            </span>
          </button>
        ))}
      </div>

      <div className={styles.phone}>
        <div className={styles.phoneBar} aria-hidden="true">
          <span />
          <span />
          <span />
          <small>Live preview</small>
        </div>
        <div aria-live="polite" className={styles.phoneBody}>
          <p key={item.question} className={styles.bubble}>
            {item.question}
          </p>
          <article key={item.label} className={styles.insight}>
            <div className={styles.insightHead}>
              <strong>
                <WarningCircle aria-hidden weight="fill" size={18} />
                The catch
              </strong>
              <span className={styles.insightArrow} aria-hidden="true">
                <ArrowUpRight weight="bold" />
              </span>
            </div>
            <h3>{item.title}</h3>
            <p>{item.detail}</p>

            <div className={styles.metricPanel}>
              <div className={styles.metricCopy}>
                <small>{item.metric}</small>
                <strong>{item.metricValue}</strong>
                <span>What could change</span>
              </div>
              <svg
                className={`${styles.metricArc} ${item.arc === "amber" ? styles.metricArcAmber : ""}`}
                viewBox="0 0 180 100"
                fill="none"
                aria-hidden="true"
              >
                <path
                  className={styles.metricTrack}
                  d="M16 92 C24 42 68 10 112 22 C138 29 156 48 164 72"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  className={styles.metricLine}
                  d="M16 92 C20 62 36 40 60 28"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <circle className={styles.metricDot} cx="60" cy="28" r="5.5" />
              </svg>
            </div>

            <p className={styles.check}>
              <CheckCircle weight="duotone" aria-hidden size={22} />
              {item.check}
            </p>

            <Link
              prefetch={false}
              className={styles.primary}
              href={"/app?q=" + encodeURIComponent(item.question)}
            >
              Compare {item.label.toLowerCase()} <ArrowRight aria-hidden weight="bold" />
            </Link>
          </article>
        </div>
      </div>
    </div>
  );
}
