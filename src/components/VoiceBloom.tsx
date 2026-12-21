import { useId, type CSSProperties, type Ref } from "react";

/** The same contour motif on the welcome and voice surfaces.
 * When `reactive` is true, the caller drives `--voice-level` (0..1) from a real
 * Web Audio AnalyserNode; otherwise the phase reflects recogniser state only. */
export function VoiceBloom({
  phase = "idle",
  reactive = false,
  svgRef,
}: {
  phase?: string;
  reactive?: boolean;
  svgRef?: Ref<SVGSVGElement>;
}) {
  const id = useId();
  return (
    <svg
      ref={svgRef}
      viewBox="-100 -100 200 200"
      aria-hidden
      className="voice-bloom"
      data-phase={phase}
      data-reactive={reactive || undefined}
      style={reactive ? ({ "--voice-level": "0" } as CSSProperties) : undefined}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#2fb7c1" />
          <stop offset=".45" stopColor="#345ce4" />
          <stop offset="1" stopColor="#906ad9" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${id})`} strokeWidth="1.6">
        {Array.from({ length: 32 }, (_, i) => (
          <ellipse
            key={i}
            rx={56 + i * 0.74}
            ry={32 + i * 0.85}
            cx={i * 0.32 - 4}
            transform={`rotate(${i * 4.8 - 60})`}
            opacity={0.48 + i * 0.016}
          />
        ))}
      </g>
    </svg>
  );
}
