/**
 * Single source of truth for the QuoteDesk brand mark geometry and core
 * brand surface hex values used by non-CSS generators (SVG favicon,
 * OpenGraph/Twitter images, PWA manifest, and error screens).
 *
 * The mark is an open-ground sculptural Q formed by a soft superellipse
 * intersecting a 45-degree comparator lens via evenodd geometry.
 */
export const BRAND_MARK_PATH =
  "M78.70 45.70C78.70 65.00 65.00 78.70 45.70 78.70C26.40 78.70 12.70 65.00 12.70 45.70C12.70 26.40 26.40 12.70 45.70 12.70C65.00 12.70 78.70 26.40 78.70 45.70ZM83.10 62.59C88.76 68.25 88.76 77.43 83.10 83.10C77.43 88.76 68.25 88.76 62.59 83.10L34.30 54.81C28.64 49.15 28.64 39.97 34.30 34.30C39.97 28.64 49.15 28.64 54.81 34.30Z";

export const BRAND_COLORS = {
  lightGround: "#f6f6f3",
  lightInk: "#171719",
  lightMuted: "#484850",
  lightLine: "#e5e5ea",
  darkGround: "#101012",
  darkInk: "#f6f6f8",
  darkMuted: "#d0d0d7",
  heroNavy: "#081c46",
  accent: "#203dbb",
  accentSoftDark: "#a4c5ff",
  catchAmber: "#fbbf24",
} as const;
