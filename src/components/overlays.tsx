/**
 * Overlay components from the design cheatsheet
 * Drawer, bottom sheet, popover, tooltip, toast, banner
 */

/**
 * Drawer - Panel sliding in from side of screen
 * Used for showing details without taking users away from current page
 * 
 * Usage: <Drawer side="right" width={480} open={open} onClose={handleClose}>
 *   <p>Full policy details...</p>
 * </Drawer>
 */

interface DrawerProps {
  side: "left" | "right" | "bottom" | "top";
  width?: number | string;
  height?: number | string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

export function Drawer({ side, width, height, open, onClose, children, className }: DrawerProps) {
  const drawerStyles = {
    left: "transform: translateX(-100%);",
    right: "transform: translateX(100%);",
    top: "transform: translateY(-100%);",
    bottom: "transform: translateY(100%);",
  };

  return (
    <div
      className`
        fixed
        inset-0
        z-50
        hidden
        data-[open]:flex
        data-[open]:items-start
        data-[open]:justify-center
        transition-transform
        duration-300
        data-[state=open]:${drawerStyles[side as keyof typeof drawerStyles]}
      `
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className`
          bg-white
          shadow-medium
          rounded-lg
          w-full max-w-2xl
          translate-x-0
          data-[open]:translate-x-[${side === "right" ? "-100%" : "100%"}]
          data-[open]:transition-transform
          data-[open]:duration-300
        `
        style={side === "right" ? { right: 0 } : { left: 0 }}
      >
        <div className="p-6 border-b hairline">
          {children}
        </div>
        <div className="p-4 pt-0 flex justify-end">
          <button
            onClick={onClose}
            className`
              text-ink-muted
              hover:text-ink
              rounded-md
              p-1
              inline-flex
              items-center
              justify-center
            `
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Bottom Sheet - Mobile version of drawer */
interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

export function BottomSheet({ open, onClose, children, className }: BottomSheetProps) {
  return (
    <div
      className`
        fixed
        inset-0
        z-50
        hidden
        data-[open]:flex
        data-[open]:items-end
        transition-transform
        duration-300
      `
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className`
          bg-white
          rounded-t-2xl
          shadow-medium
          w-full
          max-w-full
          transform
          data-[open]:translate-y-0
          data-[open]:transition-transform
          data-[open]:duration-300
        `
      >
        <div className="p-6 border-b hairline">
          {children}
        </div>
        <div className="p-4 pt-0 flex justify-end">
          <button
            onClick={onClose}
            className`
              text-ink-muted
              hover:text-ink
              rounded-md
              p-1
              inline-flex
              items-center
              justify-center
            `
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Popover - Small panel appearing next to clicked element
 * Can contain buttons, inputs, or short form
 * 
 * Usage: <Popover trigger={buttonRef}>
 *   <p>Filter options...</p>
 * </Popover>
 */

interface PopoverProps {
  trigger: React.RefObject<HTMLButtonElement>;
  children: React.ReactNode;
  position?: "top" | "bottom" | "left" | "right";
  onOutsideClick?: () => void;
  className?: string;
}

export function Popover({ trigger, children, position = "bottom", onOutsideClick, className }: PopoverProps) {
  return (
    <div
      ref={trigger}
      className`
        relative
        inline-flex
      `
    >
      {children && (
        <div
          className`
            absolute
            z-10
            mt-2
            min-w-64
            rounded-lg
            border hairline
            bg-white
            shadow-medium
            opacity-0
            pointer-events-none
            transition-opacity
            duration-200
            data-[data-open]:opacity-100
            data-[data-open]:pointer-events-auto
            data-[data-[position=bottom]]:translate-y-2
            data-[data-[position=top]]:-translate-y-2
            data-[data-[position=left]]:translate-x-2
            data-[data-[position=right]]:-translate-x-2
            ${className || ""}
          `
        >
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Tooltip - Small label on hover/focus explaining icon/button
 * Don't put important content - phones don't have hover
 * 
 * Usage: <Tooltip text="Includes 24/7 emergency assistance">
 *   <InfoIcon />
 * </Tooltip>
 */

interface TooltipProps {
  text: string;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function Tooltip({ text, children, disabled = false, className }: TooltipProps) {
  return (
    <div
      className`
        relative
        inline-block
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
      `
    >
      {children}
      <span
        className`
          invisible
          absolute
          top-0
          left-1/2
          -translate-x-1/2
          px-2
          text-xs
          text-ink-muted
          bg-white
          rounded
          shadow-medium
          opacity-0
          transition-opacity
          duration-150
          data-[data-hover]:opacity-100
          data-[data-hover]:data-[focus]:opacity-100
          data-[data-hover]:data-[data-[pointer-events]]:opacity-100
        `
        role="tooltip"
      >
        {text}
      </span>
    </div>
  );
}

/** Tooltip on hover/focus */
export function TooltipWithHover({
  text,
  children,
  disabled = false,
  onHover,
  onFocusOut,
  className,
}: {
  text: string;
  children: React.ReactNode;
  disabled?: boolean;
  onHover?: () => void;
  onFocusOut?: () => void;
  className?: string;
}) {
  return (
    <div
      className`
        relative
        inline-block
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
      `
      onMouseOver={onHover}
      onMouseOut={onFocusOut}
      onFocus={onHover}
      onBlur={onFocusOut}
    >
      {children}
      <span
        className`
          invisible
          absolute
          top-0
          left-1/2
          -translate-x-1/2
          px-2
          text-xs
          text-ink-muted
          bg-white
          rounded
          shadow-medium
          opacity-0
          transition-opacity
          duration-150
          data-[data-hover]:opacity-100
          data-[data-hover]:data-[focus]:opacity-100
          data-[data-hover]:data-[data-[pointer-events]]:opacity-100
        `
        role="tooltip"
      >
        {text}
      </span>
    </div>
  );
}

/**
 * Toast - Short message near edge of screen, disappears automatically
 * Good for confirming actions
 * 
 * Usage: <Toast
 *   message="Changes saved"
 *   action={{
 *     label: "Undo",
 *     onClick: () => undoSave()
 * }
 * } />
 */

interface ToastProps {
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  autoHide?: boolean;
  hideDelay?: number;
}

export function Toast({ message, action, autoHide = true, hideDelay = 4000 }: ToastProps) {
  const [show, setShow] = React.useState(true);
  const [opened, setOpened] = React.useState(false);

  React.useEffect(() => {
    if (show) {
      const timer = setTimeout(() => setShow(false), hideDelay);
      return () => clearTimeout(timer);
    }
  }, [show]);

  return (
    <div
      className`
        fixed
        bottom-4
        right-4
        z-50
        hidden
        flex
        flex-col
        items-start
        gap-2
        bg-white
        border hairline
        shadow-small
        rounded-lg
        p-4
        transition-all
        duration-300
        data-[show]:flex
        data-[show]:animate-in
        data-[hide]:animate-out
        data-[hide]:duration-300
      `
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded bg-brand-100 flex items-center justify-center flex-shrink-0">
          <svg
            className="w-4 h-4 text-brand-800"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14 9 10.5" />
          </svg>
        </div>
        <div>
          <p className="text-sm text-ink">{message}</p>
          {action && (
            <button
              onClick={() => {
                action.onClick();
                setShow(false);
              }}
              className`
                text-xs
                text-brand-600
                hover:underline
                mt-0.5
              `
            >
              {action.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Banner - Full-width bar for important notices
 * Stays on screen until dismissed (unlike toast which auto-hides)
 * 
 * Usage: <Banner
 *   title="3 days left on trial period"
 *  onUpgrade={handleUpgrade}
 *  onClose={handleClose}
 * >
 *   Upgrade now and save 20%
 * </Banner>
 */

interface BannerProps {
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
  onClose?: () => void;
  className?: string;
}

export function Banner({ title, subtitle, action, onAction, onClose, className }: BannerProps) {
  return (
    <div
      className`
        border-b
        hairline
        bg-white
        shadow-small
        fixed
        top-0
        left-0
        right-0
        z-50
        ${className || ""}
      `
      role="alert"
    >
      <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-ink">{title}</p>
          {subtitle && <p className="text-xs text-ink-mute">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {action && (
            <button
              onClick={onAction}
              className`
                text-sm
                font-medium
                text-brand-600
                hover:underline
              `
            >
              {action}
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className`
                text-ink-muted
                hover:text-ink
                p-1
                rounded-md
                hover:bg-gray-100
              `
            >
              SVG close icon or "×"
            </button>
          )}
        </div>
      </div>
    </div>
  );
}