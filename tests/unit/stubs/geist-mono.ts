/**
 * Vitest stand-in for geist/font/mono: the real module loads through
 * next/font/local, which only the Next compiler can resolve. Tests assert
 * behaviour, not the font itself, so the variable class is a stub string.
 */
export const GeistMono = {
  variable: "geist-mono-variable-stub",
  className: "geist-mono-class-stub",
  style: { fontFamily: "monospace" },
};
