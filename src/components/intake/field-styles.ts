/**
 * The one field surface every intake control shares: 55px tall, 16px text
 * (iOS never zooms), 8px corners on the canvas-softer fill (the spec's
 * text-input-on-soft step) and the warn border when invalid.
 */
export const FIELD_INPUT =
  "min-h-field w-full rounded-input border border-edge bg-surface-2 px-3 text-field text-ink placeholder:text-ink-subtle transition-colors duration-short ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[invalid=true]:border-warn";
