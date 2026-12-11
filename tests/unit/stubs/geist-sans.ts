/**
 * Vitest stand-in for geist/font/sans: the real module loads through
 * next/font/local, which only the Next compiler can resolve. Tests assert
 * behaviour, not the font itself, so the variable class is a stub string.
 */
export const GeistSans = {
  variable: "geist-sans-variable-stub",
  className: "geist-sans-class-stub",
  style: { fontFamily: "sans-serif" },
};
