import type { CSSProperties, Ref } from "react";

/** A simple sound-level indicator for the dictation and voice controls. */
export function VoiceBloom({
  phase = "idle",
  reactive = false,
  svgRef,
}: {
  phase?: string;
  reactive?: boolean;
  svgRef?: Ref<SVGSVGElement>;
}) {
  const heights = [12, 22, 34, 48, 62, 76, 62, 48, 34, 22, 12];
  const levels = [0.55, 0.85, 1.05, 1.25, 1.45, 1.6, 1.45, 1.25, 1.05, 0.85, 0.55];
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 120 90"
      aria-hidden
      className="voice-bloom text-ink-muted"
      data-phase={phase}
      data-reactive={reactive || undefined}
      style={{ "--voice-level": 0 } as CSSProperties}
    >
      {heights.map((height, index) => (
        <line
          key={index}
          x1={10 + index * 10}
          x2={10 + index * 10}
          y1={45 - height / 2}
          y2={45 + height / 2}
          stroke="currentColor"
          strokeWidth="3"
          style={
            reactive
              ? {
                  transform: `scaleY(calc(0.35 + var(--voice-level, 0) * ${levels[index]}))`,
                  transformOrigin: "center",
                  transformBox: "fill-box",
                }
              : undefined
          }
        />
      ))}
    </svg>
  );
}
