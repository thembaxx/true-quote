"use client";
import { useEffect, useRef } from "react";
import { FluidHover } from "@/components/ui/FluidHover";
import type { ComposerOption, ComposerPicker } from "@/lib/composer-picker";
const row =
  "block w-full min-h-11 rounded-control px-2 text-left text-body transition-[background-color,scale] duration-micro ease-ui motion-safe:active:scale-[0.98] active:bg-inset focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent";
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
      <FluidHover
        id={listboxId}
        role="listbox"
        aria-label="Follow-up tools"
        className="flex flex-col"
      >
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
            data-fluid-item=""
            className={`${row} ${index === activeIndex ? "bg-inset" : ""}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChoose(option)}
          >
            {option.kind === "command" ? (
              <span lang={language}>
                <strong className="text-ink">/{option.key}</strong>, {option.label}
              </span>
            ) : (
              <span>{option.label}</span>
            )}
          </button>
        ))}
      </FluidHover>
      {picker.options.length === 0 && (
        <p role="status" className="p-2">
          No matches. Try a shorter search or type a question.
        </p>
      )}
      <button type="button" className={row + " text-ink-muted"} onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}
