"use client";

import { useEffect, useRef } from "react";
import { useAppReducedMotion } from "@/components/motion/primitives";

const BAR_COUNT = 12;
const BAR_GAP = 2;

/**
 * Compact real-time frequency spectrum canvas rendered next to the active
 * dictation waveform bars. Connects to the live microphone via Web Audio's
 * AnalyserNode when available and cleans up tracks and context immediately
 * when dictation stops or unmounts. Falls back to a gentle harmonic pulse
 * when live audio analysis is unavailable or still starting.
 */
export function DictationVisualizer({
  active,
  phase,
  className = "",
}: {
  active: boolean;
  phase: "opening" | "listening" | "finishing";
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useAppReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
    const width = 56;
    const height = 14;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const drawBars = (levels: ArrayLike<number>, color: string) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      const barWidth = (width - BAR_GAP * (BAR_COUNT - 1)) / BAR_COUNT;
      const radius = Math.min(barWidth / 2, 1.5);
      for (let i = 0; i < BAR_COUNT; i += 1) {
        const raw = levels[i] ?? 0.15;
        const clamped = Math.max(0.14, Math.min(1, raw));
        const barHeight = Math.max(2, clamped * height);
        const x = i * (barWidth + BAR_GAP);
        const y = (height - barHeight) / 2;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, barWidth, barHeight, radius);
        } else {
          ctx.rect(x, y, barWidth, barHeight);
        }
        ctx.fill();
      }
    };

    const accent =
      typeof window !== "undefined"
        ? getComputedStyle(canvas).color || "currentColor"
        : "currentColor";

    if (reduceMotion) {
      const calm = Array.from({ length: BAR_COUNT }, (_, i) => {
        const center = (BAR_COUNT - 1) / 2;
        const falloff = 1 - Math.abs(i - center) / (center + 1);
        return 0.22 + falloff * 0.42;
      });
      drawBars(calm, accent);
      return;
    }

    let cancelled = false;
    let frame = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let bins: Uint8Array<ArrayBuffer> | null = null;
    const smooth = new Float32Array(BAR_COUNT).fill(0.18);

    const startAudio = async () => {
      if (
        phase !== "listening" ||
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof AudioContext === "undefined"
      ) {
        return;
      }
      try {
        const nextStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          nextStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = nextStream;
        const nextCtx = new AudioContext();
        audioCtx = nextCtx;
        const source = nextCtx.createMediaStreamSource(nextStream);
        const nextAnalyser = nextCtx.createAnalyser();
        nextAnalyser.fftSize = 64;
        nextAnalyser.smoothingTimeConstant = 0.78;
        source.connect(nextAnalyser);
        analyser = nextAnalyser;
        bins = new Uint8Array(new ArrayBuffer(nextAnalyser.frequencyBinCount));
      } catch {
        // Permission denied or device unavailable: stay on the gentle harmonic fallback.
      }
    };

    void startAudio();

    const tick = (now: number) => {
      if (cancelled) return;
      const t = now / 1000;
      const color =
        typeof window !== "undefined" ? getComputedStyle(canvas).color || accent : accent;

      if (analyser && bins) {
        analyser.getByteFrequencyData(bins);
        const usable = Math.max(BAR_COUNT, Math.floor(bins.length * 0.75));
        for (let i = 0; i < BAR_COUNT; i += 1) {
          const idx = Math.min(bins.length - 1, Math.floor((i / BAR_COUNT) * usable));
          const target = Math.max(0.16, bins[idx] / 255);
          smooth[i] += (target - smooth[i]) * 0.35;
        }
      } else {
        const amp = phase === "listening" ? 0.55 : 0.28;
        for (let i = 0; i < BAR_COUNT; i += 1) {
          const center = (BAR_COUNT - 1) / 2;
          const envelope = 0.45 + 0.55 * (1 - Math.abs(i - center) / (center + 1));
          const wave = 0.5 + 0.5 * Math.sin(t * 5.2 + i * 0.65);
          const target = 0.14 + envelope * wave * amp;
          smooth[i] += (target - smooth[i]) * 0.25;
        }
      }

      drawBars(smooth, color);
      frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      if (stream) stream.getTracks().forEach((track) => track.stop());
      if (audioCtx) void audioCtx.close().catch(() => {});
    };
  }, [active, phase, reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      width={56}
      height={14}
      aria-hidden
      data-frequency-visualizer=""
      className={`h-3.5 w-14 shrink-0 text-accent ${className}`}
    />
  );
}
