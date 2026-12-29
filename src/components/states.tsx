/**
 * Focus Ring - Visible outline showing keyboard focus
 * Essential for keyboard-only users
 * 
 * Prompt: Add a visible focus ring to every button, link and input:
 * 2px, in the brand color, with a 2px gap.
 */
export function useFocusRing() {
  return {
    focusVisible: "focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2",
    focusVisibleSm: "focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1",
  };
}