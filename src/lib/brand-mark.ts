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
  lightGround: "#f6f7fb",
  lightInk: "#282e3e",
  lightMuted: "#2e3856",
  lightLine: "#d9dde8",
  darkGround: "#0d1018",
  darkInk: "#eef1f8",
  darkMuted: "#c6cde0",
  heroNavy: "#282e3e",
  accent: "#2d3cc9",
  accentSoftDark: "#b5beff",
  catchAmber: "#ffc46b",
} as const;
