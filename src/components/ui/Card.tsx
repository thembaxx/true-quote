import type {
  AriaRole,
  CSSProperties,
  KeyboardEventHandler,
  MouseEventHandler,
  ReactNode,
} from "react";

/**
 * The one card surface: a shell card on the grey quote page — white in
 * light, a lightness step in dark, hairline border, soft widget shadow.
 * Sections inside a shell separate by spacing, type and hairlines — no
 * nested wells; padding stays with the caller so a row card and a full
 * card can share it.
 */
export function Card({
  children,
  className = "",
  as: Tag = "div",
  style,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  "aria-label": ariaLabel,
  "data-surface": dataSurface,
  "data-card-row": dataCardRow,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article" | "section" | "li";
  style?: CSSProperties;
  onClick?: MouseEventHandler<HTMLElement>;
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
  /** Set together with tabIndex when the whole card is the action. */
  role?: AriaRole;
  tabIndex?: number;
  "aria-label"?: string;
  "data-surface"?: string;
  "data-card-row"?: string;
}) {
  return (
    <Tag
      data-surface={dataSurface ?? "card"}
      data-card-row={dataCardRow}
      style={style}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      className={`squircle rounded-sheet border border-line/60 bg-shell shadow-link-widget ${className}`}
    >
      {children}
    </Tag>
  );
}
