/**
 * Surface patterns from the design cheatsheet
 * Hairline borders, scrims, mesh gradients, elevation, dot grid, edge fade
 */

/**
 * Hairline Border Pattern
 * 1px hairline border instead of shadows
 * Usage: className="border hairline"
 */
export function useHairlineBorder() {
  // This is a CSS utility - use class="border hairline"
  // The .hairline class is defined in globals.tailwind.css
}

/**
 * Scrim Pattern
 * Dark see-through layer for text readability on images
 * Usage: className="absolute inset-0 bg-scrim"
 */
export function useScrim() {
  // CSS class: bg-scrim (defined in tailwind config)
}

/**
 * Mesh Gradient Pattern
 * Multi-color gradient that doesn't follow straight direction
 * Usage: Apply via bg-[mesh-gradient] or inline background
 * 
 * Example CSS:
 * .mesh-gradient {
 *   background: linear-gradient(145deg, hsl(145 0% 100%), hsl(200 0% 100%), hsl(270 0% 100%));
 * }
 */
export function useMeshGradient() {
  // See CSS custom properties in globals.tailwind.css
}

/**
 * Elevation Levels
 * Three shadow levels for different UI elements
 * - shadow-none: cards (no shadow)
 * - shadow-small: dropdowns
 * - shadow-large: modals
 */
export const elevation = {
  none: "shadow-none",
  small: "shadow-small",
  medium: "shadow-medium",
  large: "shadow-large",
};

/**
 * Dot Grid Pattern
 * Small evenly spaced dots for empty background texture
 * Usage: className="bg-dot-grid"
 * 
 * Example CSS:
 * .bg-dot-grid {
 *   background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/20000%3E'%3E%3Ccircle cx='1' cy='1' r='1.5' fill='var(--color-line)'/%3E%3C/svg%3E");
 *   background-size: var(--dot-grid-spacing, 24px);
 * }
 */

/**
 * Edge Fade Pattern
 * Gradient/mask that fades content at edges
 * Usage: className="object-EdgeFade" on carousel items
 * 
 * Example CSS:
 * .EdgeFade {
 *   mask-image: linear-gradient(to right, transparent, black 10%, black 90%, transparent);
 *   mask-image: linear-gradient(to left, transparent, black 10%, black 90%, transparent);
 * }
 */