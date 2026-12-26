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
  ],
  // Ensure the @theme block values are preserved
  theme: {
    extend: {
      // Animation/transition values mirror the CSS @theme tokens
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
      },
      keyframes: {
        revealUp: {
          from: { opacity: 0, transform: "translateY(12px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
      },
    },
  },
};
