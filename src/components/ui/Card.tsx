import type { CSSProperties, MouseEventHandler, ReactNode } from "react";

/**
 * The one card surface: white in light, a lightness step in dark, hairline
 * border, rest shadow. Padding stays with the caller so a row card and a
 * full card can share it.
 */
export function Card({
  children,
  className = "",
  as: Tag = "div",
  style,
  onClick,
  "data-surface": dataSurface,
  "data-card-row": dataCardRow,
  "data-spotlight": dataSpotlight,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article" | "section" | "li";
  style?: CSSProperties;
  /** Pointer-only convenience; a visible button or link stays the keyboard action. */
  onClick?: MouseEventHandler<HTMLElement>;
  "data-surface"?: string;
  "data-card-row"?: string;
  /** Opts the surface into the pointer-tracked glow. */
  "data-spotlight"?: string;
}) {
  return (
    <Tag
      data-surface={dataSurface ?? "card"}
      data-card-row={dataCardRow}
      data-spotlight={dataSpotlight}
      style={style}
      onClick={onClick}
      className={`rounded-card border border-line bg-surface shadow-rest ${className}`}
    >
      {children}
    </Tag>
  );
}