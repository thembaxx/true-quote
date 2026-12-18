"use client";
import { useEffect, useRef } from "react";
import type { ComposerOption, ComposerPicker } from "@/lib/composer-picker";
const tap =
  "block w-full min-h-11 rounded-control px-2 text-left text-body hover:bg-inset active:bg-accent-soft";
export default function ComposerCommands({
  picker,
  activeIndex,
  listboxId,
  language,
  onChoose,
  onDismiss,
}: {
  picker: ComposerPicker;
  activeIndex: number;
  listboxId: string;
  language: string;
  onChoose: (option: ComposerOption) => void;
  onDismiss: () => void;
}) {
  const optionsRef = useRef<Array<HTMLButtonElement | null>>([]);
  useEffect(() => {
    if (activeIndex >= 0) {
      optionsRef.current[activeIndex]?.scrollIntoView?.({ block: "nearest" });
    }
  }, [activeIndex]);

  return (
    <div className="max-h-[min(16rem,36dvh)] overflow-y-auto overscroll-contain rounded-input border border-line bg-shell p-2">
      <p className="px-2 text-ink-muted">
        {picker.kind === "offer"
          ? "Reference an offer from this branch"
          : "Choose a question to edit before sending"}
      </p>
      <div id={listboxId} role="listbox" aria-label="Follow-up tools" className="flex flex-col">
        {picker.options.map((option, index) => (
          <button
            key={option.id}
            id={`${listboxId}-option-${index}`}
            ref={(element) => {
              optionsRef.current[index] = element;
            }}
            type="button"
            role="option"
            aria-selected={index === activeIndex}
            tabIndex={-1}
            className={`${tap} ${index === activeIndex ? "bg-inset" : ""}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChoose(option)}
          >
            {option.kind === "command" ? (
              <span lang={language}>
                <strong className="text-accent">/{option.key}</strong> · {option.label}
              </span>
            ) : (
              <span>{option.label}</span>
            )}
          </button>
        ))}
      </div>
      {picker.options.length === 0 && (
        <p role="status" className="p-2">
          No matches. Try a shorter search or type a question.
        </p>
      )}
      <button type="button" className={tap + " text-accent"} onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}
