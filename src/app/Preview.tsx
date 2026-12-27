"use client";
import Link from "next/link";
import { useState } from "react";
import { triggerHaptic } from "@/lib/haptics";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { Car } from "@phosphor-icons/react/dist/csr/Car";
import { FirstAidKit } from "@phosphor-icons/react/dist/csr/FirstAidKit";
import { Bank } from "@phosphor-icons/react/dist/csr/Bank";
import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import styles from "./home.module.css";

const examples = [
  {
    label: "Medical aid",
    Icon: FirstAidKit,
    question: "Compare hospital plans for me",
    title: "Hospital co-payments",
    detail: "Some plans charge extra if you use a hospital outside their network.",
    check: "Check whether your nearest hospital is in the network.",
  },
  {
    label: "Car cover",
    Icon: Car,
    question: "Compare car insurance for me",
    title: "Excess on a claim",
    detail: "A lower monthly premium can mean you pay more when you claim.",
    check: "Compare the excess with what you could pay after an accident.",
  },
  {
    label: "Personal loans",
    Icon: Bank,
    question: "Compare personal loans for me",
    title: "Total repayment",
    detail: "A longer term can lower your monthly payment while increasing the total you repay.",
    check: "Check the total including interest, fees and credit life cover.",
  },
];

export function Preview() {
  const [item, setItem] = useState(examples[0]!);
  return (
    <>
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
            <example.Icon aria-hidden weight="duotone" size={26} />
            {example.label}
          </button>
        ))}
      </div>
      <div className={styles.phone}>
        <div aria-live="polite">
          <p key={item.question} className={styles.bubble}>
            {item.question}
          </p>
          <article key={item.label}>
            <div>
              <strong>
                <WarningCircle aria-hidden weight="fill" size={20} />
                The catch
              </strong>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
              <p className={styles.check}>
                <CheckCircle weight="duotone" aria-hidden size={22} />
                {item.check}
              </p>
            </div>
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
    </>
  );
}
