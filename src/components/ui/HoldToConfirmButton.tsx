"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

/** Hold duration in milliseconds. Mirrored to CSS as --hold-duration. */
const HOLD_DURATION = 1200;

type HoldState = "idle" | "holding" | "confirmed";
type HoldInput = "pointer" | "keyboard" | "virtual";
type ActiveInput = { kind: "pointer"; pointerId: number } | { kind: "keyboard"; key: string };

function HoldLabels({
  idleLabel,
  holdingLabel,
  confirmedLabel,
}: {
  idleLabel: string;
  holdingLabel: string;
  confirmedLabel: string;
}) {
  return (
    <span className="hold-labels" aria-hidden="true">
      <span className="hold-idle">{idleLabel}</span>
      <span className="hold-waiting">{holdingLabel}</span>
      {/* Sizes the button for the confirmed layer, which sits on top. */}
      <span className="hold-sizer">{confirmedLabel}</span>
    </span>
  );
}

/**
 * A destructive action that confirms only after a continuous 1.2 second
 * press. The fill measures elapsed time linearly, so interruption reads as
 * progress lost rather than an animation running away. Keyboard holds keep
 * the same wait and accessible name; assistive-tech clicks open a dialog.
 */
export function HoldToConfirmButton({
  ariaLabel,
  idleLabel = "Hold to confirm",
  holdingLabel = "Keep holding…",
  confirmedLabel = "Confirmed",
  instructions,
  dialogTitle = "Confirm this action",
  dialogDescription = "Confirm this action?",
  dialogConfirmLabel = "Confirm",
  dialogCancelLabel = "Cancel",
  onConfirm,
  disabled = false,
  className = "",
}: {
  /** Fixed accessible name; visible labels change during the hold. */
  ariaLabel: string;
  idleLabel?: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  instructions?: string;
  dialogTitle?: string;
  dialogDescription?: string;
  dialogConfirmLabel?: string;
  dialogCancelLabel?: string;
  onConfirm: () => void | Promise<unknown>;
  disabled?: boolean;
  className?: string;
}) {
  const [state, setState] = useState<HoldState>("idle");
  const [input, setInput] = useState<HoldInput | null>(null);
  const [pressed, setPressed] = useState(false);
  const [status, setStatus] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogOutcomeRef = useRef<"confirmed" | "cancelled" | null>(null);

  const stateRef = useRef<HoldState>("idle");
  const activeInputRef = useRef<ActiveInput | null>(null);
  const armedRef = useRef(false);
  const spentRef = useRef(false);
  const pointerGrowRef = useRef({ x: 0, y: 0 });
  const holdStartRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const onConfirmRef = useRef(onConfirm);
  const instructionsId = useId();

  useEffect(() => {
    onConfirmRef.current = onConfirm;
  }, [onConfirm]);

  const setHoldState = useCallback((next: HoldState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    activeInputRef.current = null;
    armedRef.current = false;
    spentRef.current = false;
    holdStartRef.current = 0;
    setHoldState("idle");
    setInput(null);
    setPressed(false);
    setStatus("");
  }, [clearTimer, setHoldState]);

  const disarm = useCallback(() => {
    armedRef.current = false;
    setPressed(false);
    clearTimer();
    if (stateRef.current !== "holding") return;
    setHoldState("idle");
    if (performance.now() - holdStartRef.current > 300) setStatus("Cancelled");
  }, [clearTimer, setHoldState]);

  const cancelHold = useCallback(() => {
    activeInputRef.current = null;
    disarm();
  }, [disarm]);

  const confirmHold = useCallback(
    (announce = true) => {
      if (stateRef.current === "confirmed") return;
      spentRef.current = true;
      clearTimer();
      setPressed(false);
      setHoldState("confirmed");
      if (announce) setStatus("Confirmed");
      const settle = () => {
        if (!mountedRef.current) return;
        if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current && stateRef.current === "confirmed") reset();
        }, 600);
      };
      void Promise.resolve()
        .then(() => onConfirmRef.current())
        .then(settle, settle);
    },
    [clearTimer, reset, setHoldState],
  );

  const startHold = useCallback(
    (active: ActiveInput, kind: HoldInput) => {
      clearTimer();
      // Restart from zero even if the previous release is still retracting.
      progressRef.current?.getAnimations?.().forEach((animation) => animation.finish());
      activeInputRef.current = active;
      holdStartRef.current = performance.now();
      setStatus("");
      setInput(kind);
      setHoldState("holding");
      timerRef.current = window.setTimeout(confirmHold, HOLD_DURATION);
    },
    [clearTimer, confirmHold, setHoldState],
  );

  // Cancel a live pointer hold when the page or an ancestor scrolls, the
  // window loses focus, or the tab is hidden.
  useEffect(() => {
    if (state !== "holding") return;
    const onScroll = (event: Event) => {
      const button = buttonRef.current;
      if (button && event.target instanceof Node && event.target.contains(button)) cancelHold();
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [state, cancelHold]);

  useEffect(() => {
    mountedRef.current = true;
    const onWindowBlur = () => cancelHold();
    const onVisibility = () => {
      if (document.hidden) cancelHold();
    };
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimer();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    };
  }, [cancelHold, clearTimer]);

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !event.isPrimary ||
      disabled
    ) {
      return;
    }
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    if (activeInputRef.current !== null || stateRef.current === "confirmed") return;
    spentRef.current = false;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is unavailable in older environments; release still
      // cancels through pointerup/pointercancel.
    }
    const width = Number.isFinite(event.width) ? event.width : 1;
    const height = Number.isFinite(event.height) ? event.height : 1;
    pointerGrowRef.current = { x: width / 2, y: height / 2 };
    armedRef.current = true;
    setPressed(true);
    startHold({ kind: "pointer", pointerId: event.pointerId }, "pointer");
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const active = activeInputRef.current;
    if (!active || active.kind !== "pointer" || active.pointerId !== event.pointerId) return;
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const grow = pointerGrowRef.current;
    const over =
      event.clientX + grow.x >= rect.left &&
      event.clientX - grow.x <= rect.right &&
      event.clientY + grow.y >= rect.top &&
      event.clientY - grow.y <= rect.bottom;
    if (armedRef.current && !over) {
      disarm();
    } else if (!armedRef.current && over && !spentRef.current && stateRef.current === "idle") {
      armedRef.current = true;
      setPressed(true);
      startHold(active, "pointer");
    }
  };

  const handlePointerEnd = (event: PointerEvent<HTMLButtonElement>) => {
    const active = activeInputRef.current;
    if (active?.kind === "pointer" && active.pointerId === event.pointerId) cancelHold();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && stateRef.current === "holding") {
      event.preventDefault();
      event.stopPropagation();
      cancelHold();
      return;
    }
    if (event.key !== " " && event.key !== "Enter") return;
    if (event.metaKey || event.ctrlKey || event.altKey || disabled) return;
    event.preventDefault();
    if (event.repeat || activeInputRef.current !== null || stateRef.current === "confirmed") return;
    spentRef.current = false;
    startHold({ kind: "keyboard", key: event.key }, "keyboard");
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === " ") event.preventDefault();
    const active = activeInputRef.current;
    if (active?.kind === "keyboard" && active.key === event.key) cancelHold();
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (
      event.detail !== 0 ||
      activeInputRef.current !== null ||
      stateRef.current === "confirmed" ||
      disabled
    ) {
      return;
    }
    setStatus("");
    setDialogOpen(true);
  };

  const closeDialog = useCallback(
    (confirmed: boolean) => {
      dialogOutcomeRef.current = confirmed ? "confirmed" : "cancelled";
      setDialogOpen(false);
      if (confirmed) {
        setInput("virtual");
        confirmHold(false);
      }
    },
    [confirmHold],
  );

  const handleDialogExit = useCallback(() => {
    const outcome = dialogOutcomeRef.current;
    dialogOutcomeRef.current = null;
    if (outcome === "confirmed") setStatus("Confirmed");
    else if (outcome === "cancelled") setStatus("Cancelled");
  }, []);

  const durationText = `${(HOLD_DURATION / 1000).toFixed(1).replace(/\.0$/, "")} seconds`;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cn("hold-button", className)}
        style={{ "--hold-duration": `${HOLD_DURATION}ms` } as CSSProperties}
        aria-label={ariaLabel}
        aria-describedby={instructionsId}
        aria-disabled={disabled || state === "confirmed" || undefined}
        data-disabled={disabled || undefined}
        data-state={state}
        data-input={input ?? undefined}
        data-pressed={pressed ? "true" : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
        onContextMenu={(event) => {
          if (stateRef.current === "holding") event.preventDefault();
        }}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={() => cancelHold()}
        onClick={handleClick}
      >
        <HoldLabels
          idleLabel={idleLabel}
          holdingLabel={holdingLabel}
          confirmedLabel={confirmedLabel}
        />
        <span
          ref={progressRef}
          className="hold-layer hold-layer-progress"
          data-hold-progress=""
          aria-hidden="true"
        >
          <HoldLabels
            idleLabel={idleLabel}
            holdingLabel={holdingLabel}
            confirmedLabel={confirmedLabel}
          />
        </span>
        <span className="hold-layer hold-layer-done" aria-hidden="true">
          <Check aria-hidden className="size-4" weight="bold" />
          {confirmedLabel}
        </span>
      </button>
      <span id={instructionsId} className="sr-only">
        {instructions ??
          `Press and hold for ${durationText}. Release to cancel. Activate to open a confirmation dialog.`}
      </span>
      <span className="sr-only" role="status">
        {status}
      </span>
      <Sheet
        open={dialogOpen}
        onClose={() => closeDialog(false)}
        title={dialogTitle}
        initialFocus={() => cancelButtonRef.current}
        onExitComplete={handleDialogExit}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              ref={cancelButtonRef}
              variant="secondary"
              size="sm"
              onClick={() => closeDialog(false)}
            >
              {dialogCancelLabel}
            </Button>
            <Button variant="danger" size="sm" onClick={() => closeDialog(true)}>
              {dialogConfirmLabel}
            </Button>
          </div>
        }
      >
        <p className="text-body text-ink-muted">{dialogDescription}</p>
      </Sheet>
    </>
  );
}
