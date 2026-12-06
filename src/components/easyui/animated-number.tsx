"use client";

import { useEffect } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";

/**
 * Adapted from EasyUI's Animated Number (easyui.site), re-themed for True Quote.
 * The visible digits roll; the accessible label carries the final value so a
 * screen reader hears one number, not ten glyphs.
 */
export interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  stiffness?: number;
  damping?: number;
  mass?: number;
  useGrouping?: boolean;
  compact?: boolean;
  /** Group separator. Use a no-break space to keep a rand figure on one line. */
  separator?: string;
  className?: string;
}

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

function DigitColumn({
  digit,
  stiffness = 160,
  damping = 18,
  mass = 0.8,
}: {
  digit: string;
  stiffness?: number;
  damping?: number;
  mass?: number;
}) {
  const reduce = useReducedMotion();
  const isNumber = !isNaN(parseInt(digit, 10));
  const numValue = isNumber ? parseInt(digit, 10) : 0;
  const spring = useSpring(numValue, { stiffness, damping, mass });
  const y = useTransform(spring, (current) => `-${current * 10}%`);

  useEffect(() => {
    spring.set(numValue);
  }, [spring, numValue]);

  if (!isNumber) {
    return <span className="inline-block">{digit}</span>;
  }

  // The spring is the only motion here. With reduced motion the final digit is
  // set immediately, in the same column, so the number never rolls.
  if (reduce) {
    return (
      <span className="inline-flex h-[1.15em] w-[0.58em] items-center justify-center" aria-hidden>
        {digit}
      </span>
    );
  }

  return (
    <div className="relative inline-block h-[1.15em] w-[0.58em] overflow-hidden text-center leading-[1.15em]">
      <motion.div style={{ y }} className="flex select-none flex-col">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <div key={n} className="flex h-[1.15em] items-center justify-center">
            {n}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  stiffness = 170,
  damping = 22,
  mass = 0.6,
  useGrouping = true,
  compact = false,
  separator = ",",
  className,
}: AnimatedNumberProps) {
  const formatNumber = (val: number): string => {
    if (compact) {
      return new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: decimals,
        minimumFractionDigits: decimals,
      }).format(val);
    }

    const fixed = Math.abs(val).toFixed(decimals);
    const [intPart, decPart] = fixed.split(".");
    const formattedInt = useGrouping
      ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
      : intPart;
    const sign = val < 0 ? "-" : "";
    return decPart !== undefined ? `${sign}${formattedInt}.${decPart}` : `${sign}${formattedInt}`;
  };

  const formatted = formatNumber(value);
  const chars = formatted.split("");

  return (
    <span
      role="img"
      aria-label={`${prefix}${formatted}${suffix}`}
      className={cx("inline-flex items-baseline font-mono tracking-tight text-ink", className)}
    >
      <span aria-hidden className="inline-flex items-baseline">
        {prefix && <span className="mr-0.5">{prefix}</span>}
        <span className="inline-flex items-baseline overflow-hidden">
          {chars.map((char, index) => (
            <DigitColumn
              key={`${index}-${char === "," || char === "." || char === "-" ? char : "num"}`}
              digit={char}
              stiffness={stiffness}
              damping={damping}
              mass={mass}
            />
          ))}
        </span>
        {suffix && <span className="ml-0.5">{suffix}</span>}
      </span>
    </span>
  );
}