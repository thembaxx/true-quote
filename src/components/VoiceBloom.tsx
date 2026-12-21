import { useId } from "react";

/** The same contour motif on the welcome and voice surfaces. The phase is
 * recogniser state, never a claimed measurement of microphone amplitude. */
export function VoiceBloom({ phase = "idle" }: { phase?: string }) {
  const id = useId();
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden className="voice-bloom" data-phase={phase}>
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
