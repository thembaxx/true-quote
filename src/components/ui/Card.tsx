import type {
  AriaRole,
  CSSProperties,
  KeyboardEventHandler,
  MouseEventHandler,
  ReactNode,
} from "react";

/**
 * The one card surface: a white shell card at the 20px card radius on
 * the near-white canvas (a black-elevated step on the black page in
 * dark), defined by its 1px hairline alone — flat, no box-shadow;
 * depth is the hairline and the polarity-flipped black bands, as in
 * the Uber spec. Sections inside a shell separate
 * by spacing, type and hairlines — no nested wells; padding stays with
 * the caller so a row card and a full card can share it. Overlay
 * shadows belong to sheets and menus, not cards.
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
}) {
  return (
    <Tag
      data-surface={dataSurface ?? "card"}
      style={style}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      className={`rounded-card border border-line bg-shell hover-lift ${className}`}
    >
      {children}
    </Tag>
  );
}
