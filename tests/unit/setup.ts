/**
 * jsdom defines window.scrollTo as a not-implemented stub that logs a warning
 * whenever a component's "back to top" or focus handling calls it. Replace it
 * with a no-op so unit runs stay quiet without changing production behaviour.
 */
if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
  window.scrollTo = () => {};
}
