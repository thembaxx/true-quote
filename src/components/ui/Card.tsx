import type { CSSProperties, ReactNode } from "react";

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
  "data-surface": dataSurface,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article" | "section" | "li";
  style?: CSSProperties;
  "data-surface"?: string;
}) {
  return (
    <Tag
      data-surface={dataSurface ?? "card"}
      style={style}
      className={`rounded-card border border-line bg-surface shadow-rest ${className}`}
    >
      {children}
    </Tag>
  );
}