/** @type {import('tailwindcss').Config} */
module.exports = {
  safelist: [
    // Motion & animation utilities
    "duration-micro",
    "duration-short",
    "duration-medium",
    "duration-long",
    "duration-fast",
    "duration-base",
    "duration-slow",
    // Easing utilities
    "ease-ui",
    "ease-editorial",
    "ease-strong-out",
    "ease-house",
    "ease-inout",
    "ease-inout-strong",
    "ease-bounce-link",
    // Custom components
    "hover-lift",
    "reveal-up",
    "stagger-children",
    "press-scale",
    // Focus accessibility
    "focus-visible",
    // Surface patterns
    "hairline",
    "scrim",
    "mesh-gradient",
    "dot-grid",
    "edge-fade",
    // Text patterns
    "line-clamp",
    "balanced-text",
  ],
  // Ensure the @theme block values are preserved
  theme: {
    extend: {
      // Animation/transition values mirror the @theme tokens
      transitionProperty: {
        none: "none",
        height: "height",
        spacing: "spacing",
        transform: "transform",
        colors: "colors",
        opacity: "opacity",
        shadow: "shadow",
      },
      animation: {
        "reveal-up": "revealUp 500ms var(--ease-editorial) forwards",
        "stagger-in": "staggerIn 200ms var(--ease-editorial) forwards",
        crossfade: "crossfade 150ms var(--ease-editorial) forwards",
        marquee: "marquee 20s linear infinite",
      },
      keyframes: {
        revealUp: {
          from: { opacity: 0, transform: "translateY(12px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
        staggerIn: {
          from: { opacity: 0, transform: "translateY(8px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
        crossfade: {
          from: { opacity: 1 },
          to: { opacity: 0 },
        },
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
      },
      // Container max-width
      container: {
        center: true,
        padding: {
          DEFAULT: "16px",
          sm: "16px",
          lg: "24px",
        },
        maxWidth: {
          sm: "640px",
          md: "768px",
          lg: "1024px",
          xl: "1200px",
        },
      },
      // Hairline border (1px, low opacity)
      borderWidth: {
        hairline: "1px",
      },
      // Hairline color utilities (black at 8% opacity)
      colors: {
        hairline: "rgba(0, 0, 0, 0.08)",
        "hairline-mute": "rgba(0, 0, 0, 0.12)",
        scrim: "rgb(40 46 62 / 0.48)",
        "scrim-soft": "rgb(40 46 62 / 0.3)",
        "mesh-gradient": "initial", // set via backgroundImage
        "dot-grid": "rgba(0, 0, 0, 0.03)",
        "edge-fade": "rgba(0, 0, 0, 0.15)",
        // Elevation shadows
        "shadow-none": "0 0 transparent",
        "shadow-small": "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        "shadow-medium": "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
        "shadow-large": "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
      },
    },
  },
};
