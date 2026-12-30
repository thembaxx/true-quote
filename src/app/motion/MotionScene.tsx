"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { Pause } from "@phosphor-icons/react/dist/csr/Pause";
import { Play } from "@phosphor-icons/react/dist/csr/Play";
import { Button } from "@/components/ui/Button";
import {
  paintScene,
  SCENE_DURATION,
  SCENE_FPS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  type MotionSceneData,
} from "./scene";

declare global {
  interface Window {
    d3Motion?: {
      width: number;
      height: number;
      duration: number;
      fps: number;
      ready: Promise<void>;
      renderAt: (seconds: number, target?: HTMLCanvasElement) => HTMLCanvasElement;
    };
  }
}

/** A settled frame on The catch view, shown first when motion is reduced. */
const KEY_FRAME = 7.4;

// One entry per weight and family the scene draws with. The size in the
// shorthand does not change which face loads.
const FONT_LOADS = [
  '400 16px "Geist Smart"',
  '500 16px "Geist Smart"',
  '600 16px "Geist Smart"',
  '400 16px "Geist Display"',
  '600 16px "Geist Display"',
];
const FONT_SAMPLE = "QuoteDesk R2 176 compare";

function formatTime(seconds: number) {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const hundredths = Math.floor((clamped * 100) % 100);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(minutes)}:${pad(secs)}.${pad(hundredths)}`;
}

export function MotionScene({ data }: { data: MotionSceneData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const playheadRef = useRef(0);
  const playingRef = useRef(true);
  /**
   * True while a frame rendered by `renderAt` owns the visible canvas: the
   * preview clock stays paused and must not resize or repaint over it.
   */
  const holdCanvasRef = useRef(false);
  const wakeRef = useRef<(() => void) | null>(null);
  const [playing, setPlaying] = useState(true);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(false);

  // Reduced motion: start paused on a settled frame so the live preview never
  // plays on its own. Pressing Play is an explicit request.
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = (initial: boolean) => {
      if (!query.matches) return;
      playingRef.current = false;
      if (initial) playheadRef.current = KEY_FRAME;
      setPlaying(false);
      setReduced(true);
      wakeRef.current?.();
    };
    apply(true);
    const onChange = () => apply(false);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frameId = 0;
    let running = false;
    let lastNow = 0;
    let disposed = false;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const updateReadouts = () => {
      const elapsed = Math.min(playheadRef.current, SCENE_DURATION);
      const label = formatTime(elapsed);
      if (timeRef.current && timeRef.current.textContent !== label) {
        timeRef.current.textContent = label;
      }
      const slider = sliderRef.current;
      if (slider) {
        const value = elapsed.toFixed(2);
        if (slider.value !== value) slider.value = value;
        if (slider.getAttribute("aria-valuetext") !== label) {
          slider.setAttribute("aria-valuetext", label);
        }
      }
      if (fillRef.current) {
        fillRef.current.style.transform = `translateX(-${100 - (elapsed / SCENE_DURATION) * 100}%)`;
      }
    };

    const paintNow = () => {
      syncSize();
      paintScene(canvas, playheadRef.current, data);
      updateReadouts();
    };

    const stopClock = () => {
      running = false;
      if (frameId) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }
    };

    const tick = (now: number) => {
      if (disposed || !running) return;
      if (!playingRef.current || document.hidden || holdCanvasRef.current) {
        stopClock();
        return;
      }
      if (!lastNow) lastNow = now;
      // Clamp long gaps so a stalled tab does not jump the preview ahead.
      const dt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      playheadRef.current = (playheadRef.current + dt) % SCENE_DURATION;
      syncSize();
      paintScene(canvas, playheadRef.current, data);
      updateReadouts();
      frameId = window.requestAnimationFrame(tick);
    };

    const startClock = () => {
      if (running || disposed) return;
      running = true;
      lastNow = 0;
      frameId = window.requestAnimationFrame(tick);
    };

    const refresh = () => {
      if (disposed) return;
      if (playingRef.current && !document.hidden && !holdCanvasRef.current) {
        startClock();
      } else {
        stopClock();
        if (!holdCanvasRef.current) paintNow();
      }
    };
    wakeRef.current = refresh;

    const readyPromise = (async () => {
      try {
        await Promise.all(FONT_LOADS.map((font) => document.fonts.load(font, FONT_SAMPLE)));
        await document.fonts.ready;
        const missing = FONT_LOADS.filter((font) => !document.fonts.check(font, FONT_SAMPLE));
        if (missing.length) {
          console.warn("D3Motion: fonts unavailable, drawing with fallback stack", missing);
        }
      } catch {
        console.warn("D3Motion: font loading failed, drawing with fallback stack");
      }
    })();

    // Reference render contract for exporters. Await ready, then call
    // renderAt(seconds) to draw that timestamp synchronously from scratch.
    window.d3Motion = {
      width: SCENE_WIDTH,
      height: SCENE_HEIGHT,
      duration: SCENE_DURATION,
      fps: SCENE_FPS,
      ready: readyPromise.then(() => undefined),
      renderAt(seconds, target) {
        const targetCanvas = target ?? canvas;
        const count = Math.round(SCENE_DURATION * SCENE_FPS);
        const frame = Math.round(Math.max(0, seconds) * SCENE_FPS) % count;
        const time = frame / SCENE_FPS;
        if (targetCanvas === canvas) {
          playingRef.current = false;
          setPlaying(false);
          holdCanvasRef.current = true;
          if (canvas.width !== SCENE_WIDTH) canvas.width = SCENE_WIDTH;
          if (canvas.height !== SCENE_HEIGHT) canvas.height = SCENE_HEIGHT;
          playheadRef.current = time;
          stopClock();
          updateReadouts();
        }
        paintScene(targetCanvas, time, data);
        return targetCanvas;
      },
    };

    const onVisibility = () => {
      if (document.hidden) stopClock();
      else refresh();
    };
    const onResize = () => {
      if (!playingRef.current && !holdCanvasRef.current) paintNow();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    observer?.observe(canvas);

    // Paint the first frame (or the reduced-motion key frame) right away,
    // then repaint once fonts have arrived.
    refresh();
    readyPromise.then(() => {
      if (disposed) return;
      setReady(true);
      if (!holdCanvasRef.current) paintNow();
    });

    return () => {
      disposed = true;
      stopClock();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
      if (wakeRef.current === refresh) wakeRef.current = null;
      delete window.d3Motion;
    };
  }, [data]);

  function togglePlay() {
    holdCanvasRef.current = false;
    const next = !playingRef.current;
    playingRef.current = next;
    setPlaying(next);
    wakeRef.current?.();
  }

  function restart() {
    holdCanvasRef.current = false;
    playheadRef.current = 0;
    wakeRef.current?.();
  }

  function seek(value: number) {
    holdCanvasRef.current = false;
    playheadRef.current = Math.max(0, Math.min(SCENE_DURATION, value));
    if (playingRef.current) {
      playingRef.current = false;
      setPlaying(false);
    }
    wakeRef.current?.();
  }

  const [first, second] = data.rows;
  const catchName = data.riskLabel.toLowerCase();
  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <div className="relative aspect-video w-full bg-canvas">
          <canvas
            ref={canvasRef}
            id="scene"
            width={SCENE_WIDTH}
            height={SCENE_HEIGHT}
            role="img"
            aria-label={`QuoteDesk comparison scene. ${first.name} ${first.product} costs ${first.monthly} per month with a ${first.risk} ${catchName}. ${second.name} ${second.product} costs ${second.monthly} per month with a ${second.risk} ${catchName}. The cursor switches from Monthly to Annual, then to The catch, and back to Monthly.`}
            className="absolute inset-0 size-full"
          >
            {data.question}. {first.name} {first.product} costs {first.monthly} per month with a{" "}
            {first.risk} {catchName}. {second.name} {second.product} costs {second.monthly} per
            month with a {second.risk} {catchName}.
          </canvas>
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            icon={
              playing ? (
                <Pause aria-hidden className="size-4" weight="fill" />
              ) : (
                <Play aria-hidden className="size-4" weight="fill" />
              )
            }
            onClick={togglePlay}
          >
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowCounterClockwise aria-hidden className="size-4" weight="bold" />}
            onClick={restart}
          >
            Restart
          </Button>
          <p className="ml-auto flex items-baseline gap-2 text-caption tabular-nums text-ink-mute">
            <span ref={timeRef} aria-hidden="true">
              00:00.00
            </span>
            <span aria-hidden="true">/ {formatTime(SCENE_DURATION)}</span>
          </p>
        </div>

        <div className="relative flex h-11 items-center">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-line"
          >
            <span ref={fillRef} className="block h-full w-full rounded-full bg-accent-fill" />
          </span>
          <input
            ref={sliderRef}
            type="range"
            min={0}
            max={SCENE_DURATION}
            step={0.01}
            defaultValue={0}
            aria-label="Scene time"
            aria-valuetext="00:00.00"
            className="range-control relative z-10"
            onChange={(event) => seek(Number(event.target.value))}
          />
        </div>

        <p className="text-footnote text-ink-mute">
          {ready ? "Ready" : "Loading fonts"} · {SCENE_WIDTH} × {SCENE_HEIGHT} · {SCENE_FPS} fps ·{" "}
          {SCENE_DURATION} s loop. Exporters await{" "}
          <code className="font-mono text-ink-subtle">window.d3Motion.ready</code>, then call{" "}
          <code className="font-mono text-ink-subtle">renderAt(seconds)</code>.
          {reduced ? " Reduced motion is on, so the preview starts paused on The catch view." : ""}
        </p>
      </div>

      <details className="rounded-card border border-line bg-surface px-4 py-3 sm:px-5">
        <summary className="flex min-h-11 cursor-pointer items-center text-callout font-medium text-ink">
          Scene transcript
        </summary>
        <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-callout text-ink-mute">
          <li>
            Question: {data.question}. Inputs: {data.inputs}.
          </li>
          <li>
            Monthly premiums: {first.name} {first.product} at {first.monthly} with a {first.risk}{" "}
            {catchName}; {second.name} {second.product} at {second.monthly} with a {second.risk}{" "}
            {catchName}. {data.differences.monthly}
          </li>
          <li>
            Annual view: {first.name} {first.total} and {second.name} {second.total} in{" "}
            {data.period.toLowerCase()}. {data.differences.annual}
          </li>
          <li>
            The catch view shows the fine print on each card. {first.name}: {first.catchText}{" "}
            {second.name}: {second.catchText}
          </li>
          <li>The cursor returns the view to Monthly, and the loop starts again.</li>
        </ol>
      </details>
    </div>
  );
}
