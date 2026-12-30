/**
 * Deterministic D3Motion scene for the QuoteDesk comparison demo.
 *
 * One visible 1920 x 1080 canvas, evaluated only from the timestamp in
 * seconds. No wall clock, no randomness, no last-frame state: seeking emits
 * the same pixels every time. The preview driver lives in MotionScene.tsx.
 *
 * Story (22 s loop):
 * - Rest on the medical-aid comparison (Momentum Health vs Bonitas) with the
 *   figures at monthly premiums.
 * - The scripted cursor switches the view to Annual (figures roll locally),
 *   then to The catch (the figure block rolls to the real fine print), then
 *   grazes both provider columns so one wash highlight glides between them.
 * - The cursor returns to Monthly, rolls the figures back, and settles at its
 *   starting pose so the loop matches frame 0.
 */
import { BRAND_MARK_PATH } from "@/lib/brand-mark";

export const SCENE_WIDTH = 1920;
export const SCENE_HEIGHT = 1080;
export const SCENE_FPS = 60;
export const SCENE_DURATION = 22;

export type MotionRow = {
  name: string;
  product: string;
  monthly: string;
  total: string;
  risk: string;
  /** The real finePrintCatch fine print, kept verbatim. */
  catchText: string;
  tile: { bg: string; fg: string; label: string };
};

export type MotionSceneData = {
  question: string;
  inputs: string;
  note: string;
  period: string;
  riskLabel: string;
  rows: [MotionRow, MotionRow];
  differences: { monthly: string; annual: string };
  action: string;
};

type Ctx = CanvasRenderingContext2D;
type ViewState = 0 | 1 | 2;

const C = {
  canvas: "#f6f7fb",
  surface: "#ffffff",
  line: "#d9dde8",
  lineSoft: "#e6e9f2",
  ink: "#282e3e",
  inkMuted: "#2e3856",
  inkSubtle: "#424d68",
  inkMute: "#586380",
  accent: "#2d3cc9",
  accentFill: "#2f3fd6",
  accentSoft: "#edefff",
  catch: "#7c3e06",
  catchSoft: "#fff1d6",
} as const;

const SANS = '"Geist Smart", system-ui, sans-serif';
const DISPLAY = '"Geist Display", "Geist Smart", system-ui, sans-serif';

/* ---------------------------------------------------------------- *
 * Geometry (logical pixels on the 1920 x 1080 scene)
 * ---------------------------------------------------------------- */

const PANEL = { x: 792, y: 148, w: 1032, h: 732 };
const TAB_TRACK = { x: 828, y: 184, w: 480, h: 58 };
const TAB_PAD = 4;
const TAB_ITEM_W = (TAB_TRACK.w - TAB_PAD * 2) / 3;
const TAB_CY = TAB_TRACK.y + TAB_TRACK.h / 2;
const TAB_CX = [0, 1, 2].map((i) => TAB_TRACK.x + TAB_PAD + TAB_ITEM_W * (i + 0.5));
const TAB_LABELS = ["Monthly", "Annual", "The catch"] as const;

const COL_X = [828, 1332] as const;
const COL_W = 456;
const DIVIDER_X = 1308;
const FIG = { y: 496, h: 194 };
const DELTA = { x: 828, y: 716, w: 960, h: 54 };

const HOME = { x: 1806, y: 998 };
/** Empty top-right corner of each column, clear of the provider copy. */
const CARD_POINT = [
  { x: COL_X[0] + COL_W - 36, y: 378 },
  { x: COL_X[1] + COL_W - 36, y: 378 },
] as const;
/** Quiet spot in the panel header, between the tabs and the inputs label. */
const TAB_REST = { x: 1428, y: TAB_CY } as const;

/* ---------------------------------------------------------------- *
 * Timeline (seconds). Every value is an absolute scene time.
 * ---------------------------------------------------------------- */

const CLICK = { annual: 2.1, catch: 5.7, monthly: 18.2 } as const;

const SWITCHES: ReadonlyArray<{
  at: number;
  from: ViewState;
  to: ViewState;
  dur: number;
}> = [
  { at: CLICK.annual, from: 0, to: 1, dur: 0.46 },
  { at: CLICK.catch, from: 1, to: 2, dur: 0.52 },
  { at: CLICK.monthly, from: 2, to: 0, dur: 0.46 },
];

const THUMB_DUR = 0.42;

type CursorKey = { end: number; x: number; y: number; arc?: number };

/**
 * Hold keys repeat the previous point; travel keys move from the previous
 * key's point to their own. After each click the cursor drifts to the quiet
 * header spot so the active tab label stays readable while the viewer reads:
 * Annual (0.70-1.90, click 2.10, rest 2.50-3.05), The catch (4.20-5.40,
 * click 5.70, rest 6.00-6.55), card 1 (8.60-9.40), card 2 (10.30-11.10),
 * home (11.90-13.00), hold, Monthly (16.80-17.90, click 18.20, rest
 * 18.50-19.05), home (19.55-20.75), rest.
 */
const CURSOR_KEYS: readonly CursorKey[] = [
  { end: 0.7, x: HOME.x, y: HOME.y },
  { end: 1.9, x: TAB_CX[1], y: TAB_CY, arc: -28 },
  { end: 2.5, x: TAB_CX[1], y: TAB_CY },
  { end: 3.05, x: TAB_REST.x, y: TAB_REST.y },
  { end: 4.2, x: TAB_REST.x, y: TAB_REST.y },
  { end: 5.4, x: TAB_CX[2], y: TAB_CY, arc: -16 },
  { end: 6.0, x: TAB_CX[2], y: TAB_CY },
  { end: 6.55, x: TAB_REST.x, y: TAB_REST.y },
  { end: 8.6, x: TAB_REST.x, y: TAB_REST.y },
  { end: 9.4, x: CARD_POINT[0].x, y: CARD_POINT[0].y, arc: 26 },
  { end: 10.3, x: CARD_POINT[0].x, y: CARD_POINT[0].y },
  { end: 11.1, x: CARD_POINT[1].x, y: CARD_POINT[1].y, arc: 12 },
  { end: 11.9, x: CARD_POINT[1].x, y: CARD_POINT[1].y },
  { end: 13.0, x: HOME.x, y: HOME.y, arc: 24 },
  { end: 16.8, x: HOME.x, y: HOME.y },
  { end: 17.9, x: TAB_CX[0], y: TAB_CY, arc: -28 },
  { end: 18.5, x: TAB_CX[0], y: TAB_CY },
  { end: 19.05, x: TAB_REST.x, y: TAB_REST.y },
  { end: 19.55, x: TAB_REST.x, y: TAB_REST.y },
  { end: 20.75, x: HOME.x, y: HOME.y, arc: 18 },
  { end: SCENE_DURATION, x: HOME.x, y: HOME.y },
];

/* ---------------------------------------------------------------- *
 * Curves and pure helpers
 * ---------------------------------------------------------------- */

function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const error = sampleX(t) - x;
      if (Math.abs(error) < 1e-5) break;
      const slope = slopeX(t);
      if (Math.abs(slope) < 1e-6) break;
      t -= error / slope;
    }
    if (!Number.isFinite(t) || t < 0 || t > 1) {
      let low = 0;
      let high = 1;
      t = 0.5;
      for (let i = 0; i < 24; i++) {
        if (sampleX(t) < x) low = t;
        else high = t;
        t = (low + high) / 2;
      }
    }
    return sampleY(t);
  };
}

const easeSettle = cubicBezier(0.22, 0.8, 0.2, 1);
const easeLocal = cubicBezier(0.4, 0, 0.2, 1);
const easeCursor = cubicBezier(0.35, 0, 0.2, 1);

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function smoothStep(t: number, a: number, b: number) {
  if (t <= a) return 0;
  if (t >= b) return 1;
  const u = (t - a) / (b - a);
  return u * u * (3 - 2 * u);
}

function channels(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function withAlpha(hex: string, alpha: number) {
  const [r, g, b] = channels(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mix(a: string, b: string, amount: number) {
  const [ar, ag, ab] = channels(a);
  const [br, bg, bb] = channels(b);
  const k = clamp01(amount);
  return `rgb(${Math.round(ar + (br - ar) * k)}, ${Math.round(ag + (bg - ag) * k)}, ${Math.round(
    ab + (bb - ab) * k,
  )})`;
}

function thumbAt(t: number) {
  let position = 0;
  for (const s of SWITCHES) {
    if (t < s.at) break;
    if (t < s.at + THUMB_DUR) {
      const p = easeSettle((t - s.at) / THUMB_DUR);
      return s.from + (s.to - s.from) * p;
    }
    position = s.to;
  }
  return position;
}

function viewAt(t: number): { from: ViewState; to: ViewState; progress: number } {
  let from: ViewState = 0;
  let to: ViewState = 0;
  let progress = 1;
  for (const s of SWITCHES) {
    if (t < s.at) break;
    from = s.from;
    to = s.to;
    progress = t < s.at + s.dur ? easeLocal((t - s.at) / s.dur) : 1;
  }
  return { from, to, progress };
}

function pressPulse(t: number, click: number) {
  const start = click - 0.03;
  const end = click + 0.15;
  if (t <= start || t >= end) return 0;
  return Math.sin((Math.PI * (t - start)) / (end - start));
}

function hoverAt(t: number) {
  const opacity = smoothStep(t, 8.85, 9.35) * (1 - smoothStep(t, 11.95, 12.35));
  const pos = easeSettle(clamp01((t - 10.3) / 0.8));
  return { opacity, pos };
}

function cursorAt(t: number) {
  let prevX = HOME.x;
  let prevY = HOME.y;
  let prevT = 0;
  for (const key of CURSOR_KEYS) {
    if (t <= key.end) {
      const span = key.end - prevT;
      const raw = span <= 0 ? 1 : (t - prevT) / span;
      const p = easeCursor(clamp01(raw));
      const dx = key.x - prevX;
      const dy = key.y - prevY;
      const length = Math.hypot(dx, dy) || 1;
      const nx = -dy / length;
      const ny = dx / length;
      const arc = (key.arc ?? 0) * Math.sin(Math.PI * p);
      return { x: prevX + dx * p + nx * arc, y: prevY + dy * p + ny * arc };
    }
    prevX = key.x;
    prevY = key.y;
    prevT = key.end;
  }
  return { x: HOME.x, y: HOME.y };
}

/* ---------------------------------------------------------------- *
 * Canvas primitives
 * ---------------------------------------------------------------- */

function setSpacing(g: Ctx, value: string) {
  const target = g as Ctx & { letterSpacing?: string };
  if ("letterSpacing" in target && typeof target.letterSpacing === "string") {
    target.letterSpacing = value;
  }
}

function setFont(g: Ctx, weight: number, size: number, family: string) {
  g.font = `${weight} ${size}px ${family}`;
}

function roundRectPath(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.arcTo(x + w, y, x + w, y + rr, rr);
  g.lineTo(x + w, y + h - rr);
  g.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  g.lineTo(x + rr, y + h);
  g.arcTo(x, y + h, x, y + h - rr, rr);
  g.lineTo(x, y + rr);
  g.arcTo(x, y, x + rr, y, rr);
  g.closePath();
}

function fillRound(g: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  roundRectPath(g, x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
}

function strokeRound(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  width: number,
) {
  roundRectPath(g, x, y, w, h, r);
  g.strokeStyle = stroke;
  g.lineWidth = width;
  g.stroke();
}

type TextOptions = {
  weight: number;
  size: number;
  family?: string;
  color: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  spacing?: string;
};

function text(g: Ctx, value: string, x: number, y: number, options: TextOptions) {
  g.save();
  setFont(g, options.weight, options.size, options.family ?? SANS);
  g.fillStyle = options.color;
  g.textAlign = options.align ?? "left";
  g.textBaseline = options.baseline ?? "alphabetic";
  if (options.spacing) setSpacing(g, options.spacing);
  g.fillText(value, x, y);
  g.restore();
}

function fitText(g: Ctx, value: string, maxWidth: number) {
  if (g.measureText(value).width <= maxWidth) return value;
  let trimmed = value;
  while (trimmed.length > 1 && g.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

/**
 * Break on ordinary spaces only, so currency amounts whose digits are joined
 * by a non-breaking space ("R2 100") never split across lines.
 */
function wrapLines(g: Ctx, value: string, maxWidth: number) {
  const words = value.split(/ +/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (!line || g.measureText(next).width <= maxWidth) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function wrapText(g: Ctx, value: string, maxWidth: number, maxLines: number) {
  const lines = wrapLines(g, value, maxWidth);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && g.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, -1);
  }
  kept[maxLines - 1] = `${last.replace(/\s+\S*$/, "").trimEnd()}…`;
  return kept;
}

let cachedBrandPath: Path2D | null = null;
function brandPath() {
  if (cachedBrandPath) return cachedBrandPath;
  if (typeof Path2D === "undefined") return null;
  cachedBrandPath = new Path2D(BRAND_MARK_PATH);
  return cachedBrandPath;
}

function drawWarningIcon(g: Ctx, cx: number, cy: number, r: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  const width = Math.max(1.8, r * 0.2);
  g.lineWidth = width;
  g.lineCap = "round";
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(cx, cy - r * 0.46);
  g.lineTo(cx, cy + r * 0.08);
  g.stroke();
  g.beginPath();
  g.arc(cx, cy + r * 0.43, width * 0.85, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawCheckCircle(g: Ctx, cx: number, cy: number, r: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(cx - r * 0.42, cy + r * 0.02);
  g.lineTo(cx - r * 0.1, cy + r * 0.32);
  g.lineTo(cx + r * 0.45, cy - r * 0.3);
  g.stroke();
  g.restore();
}

function drawArrowRight(g: Ctx, x: number, cy: number, size: number, color: string, width: number) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(x, cy);
  g.lineTo(x + size, cy);
  g.moveTo(x + size - size * 0.34, cy - size * 0.34);
  g.lineTo(x + size, cy);
  g.lineTo(x + size - size * 0.34, cy + size * 0.34);
  g.stroke();
  g.restore();
}

function drawArrowUp(g: Ctx, cx: number, tipY: number, size: number, color: string, width: number) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(cx, tipY + size);
  g.lineTo(cx, tipY);
  g.moveTo(cx - size * 0.34, tipY + size * 0.34);
  g.lineTo(cx, tipY);
  g.lineTo(cx + size * 0.34, tipY + size * 0.34);
  g.stroke();
  g.restore();
}

/* ---------------------------------------------------------------- *
 * Scene pieces
 * ---------------------------------------------------------------- */

function drawMast(g: Ctx) {
  const size = 44;
  const x = 96;
  const y = 46;
  fillRound(g, x, y, size, size, 10, C.accentFill);
  const path = brandPath();
  if (path) {
    g.save();
    g.translate(x + size / 2, y + size / 2);
    const s = (size * 0.58) / 100;
    g.scale(s, s);
    g.translate(-50, -50);
    g.fillStyle = C.surface;
    g.fill(path, "evenodd");
    g.restore();
  }
  text(g, "QuoteDesk", x + size + 16, y + 31, {
    weight: 600,
    size: 30,
    family: DISPLAY,
    color: C.ink,
    spacing: "-0.6px",
  });
}

function drawIntro(g: Ctx, data: MotionSceneData) {
  g.fillStyle = C.accent;
  g.fillRect(96, 196, 28, 3);
  text(g, "Example comparison", 136, 204, {
    weight: 600,
    size: 19,
    color: C.accent,
    spacing: "0.4px",
  });

  text(g, "The fine print,", 96, 296, {
    weight: 600,
    size: 70,
    family: DISPLAY,
    color: C.ink,
    spacing: "-2.8px",
  });
  text(g, "brought forward.", 96, 368, {
    weight: 600,
    size: 70,
    family: DISPLAY,
    color: C.ink,
    spacing: "-2.8px",
  });

  g.save();
  setFont(g, 400, 25, SANS);
  const lines = wrapText(g, data.note, 600, 4);
  g.fillStyle = C.inkMute;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  lines.forEach((line, i) => g.fillText(line, 96, 436 + i * 37));
  g.restore();

  // The question, kept as a quiet composer card.
  const qx = 96;
  const qy = 552;
  const qw = 600;
  const qh = 124;
  g.save();
  g.shadowColor = "rgba(37, 72, 155, 0.10)";
  g.shadowBlur = 30;
  g.shadowOffsetY = 12;
  fillRound(g, qx, qy, qw, qh, 20, C.surface);
  g.restore();
  strokeRound(g, qx, qy, qw, qh, 20, C.line, 1.5);

  g.save();
  setFont(g, 500, 24, SANS);
  g.fillStyle = C.ink;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillText(fitText(g, data.question, qw - 28 - 76), qx + 28, qy + 52);
  setFont(g, 400, 19, SANS);
  g.fillStyle = C.inkMute;
  g.fillText(fitText(g, data.inputs, qw - 28 - 76), qx + 28, qy + 88);
  g.restore();

  const cx = qx + qw - 48;
  const cy = qy + qh / 2;
  g.beginPath();
  g.arc(cx, cy, 24, 0, Math.PI * 2);
  g.fillStyle = C.accentFill;
  g.fill();
  drawArrowUp(g, cx, cy - 11, 22, C.surface, 2.6);

  drawCheckCircle(g, 108, 720, 10, C.inkSubtle);
  text(g, "No sign-up or phone number needed", 130, 727, {
    weight: 400,
    size: 20,
    color: C.inkSubtle,
  });
}

function drawTabs(g: Ctx, t: number) {
  fillRound(g, TAB_TRACK.x, TAB_TRACK.y, TAB_TRACK.w, TAB_TRACK.h, TAB_TRACK.h / 2, C.accentSoft);
  const pos = thumbAt(t);
  const tx = TAB_TRACK.x + TAB_PAD + pos * TAB_ITEM_W;
  const ty = TAB_TRACK.y + TAB_PAD;
  const th = TAB_TRACK.h - TAB_PAD * 2;
  g.save();
  g.shadowColor = "rgba(40, 46, 62, 0.14)";
  g.shadowBlur = 8;
  g.shadowOffsetY = 2;
  fillRound(g, tx, ty, TAB_ITEM_W, th, th / 2, C.surface);
  g.restore();
  strokeRound(g, tx, ty, TAB_ITEM_W, th, th / 2, C.accent, 1.5);

  TAB_LABELS.forEach((label, i) => {
    const active = clamp01(1 - Math.abs(pos - i));
    const press =
      i === 1
        ? pressPulse(t, CLICK.annual)
        : i === 2
          ? pressPulse(t, CLICK.catch)
          : pressPulse(t, CLICK.monthly);
    const scale = 1 - 0.06 * press;
    g.save();
    g.translate(TAB_CX[i], TAB_CY);
    g.scale(scale, scale);
    g.font = `${active > 0.5 ? 600 : 500} 21px ${SANS}`;
    g.fillStyle = mix(C.inkMute, C.accent, active);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, 0, 1);
    g.restore();
  });
}

function drawFigure(
  g: Ctx,
  row: MotionRow,
  x: number,
  view: ViewState,
  dy: number,
  data: MotionSceneData,
) {
  if (view === 2) {
    // The catch view keeps the full fine print verbatim. Step down a size
    // until every line fits inside the figure block; never drop sentences.
    // Drawn in the Geist Display face at 400: the static Geist Smart 400 face
    // renders the percent sign as a broken glyph, and "30%" is in this copy.
    g.save();
    const top = FIG.y + 30;
    const bottom = FIG.y + FIG.h - 6;
    const sizes: ReadonlyArray<readonly [number, number]> = [
      [20, 27],
      [19, 25.5],
      [18, 24.5],
      [17, 23.5],
      [16, 22],
    ];
    let placed = false;
    for (const [size, lineHeight] of sizes) {
      setFont(g, 400, size, DISPLAY);
      const lines = wrapLines(g, row.catchText, COL_W);
      if (top + (lines.length - 1) * lineHeight <= bottom) {
        g.fillStyle = C.ink;
        g.textAlign = "left";
        g.textBaseline = "alphabetic";
        lines.forEach((line, i) => g.fillText(line, x, top + i * lineHeight + dy));
        placed = true;
        break;
      }
    }
    if (!placed) {
      const maxLines = Math.floor((bottom - top) / 22) + 1;
      setFont(g, 400, 16, DISPLAY);
      const lines = wrapText(g, row.catchText, COL_W, maxLines);
      g.fillStyle = C.ink;
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      lines.forEach((line, i) => g.fillText(line, x, top + i * 22 + dy));
    }
    g.restore();
    return;
  }
  const amount = view === 0 ? row.monthly : row.total;
  const caption = view === 0 ? "per month" : data.period;
  text(g, amount, x, 584 + dy, {
    weight: 600,
    size: 62,
    family: DISPLAY,
    color: C.ink,
    spacing: "-1.2px",
  });
  text(g, caption, x, 626 + dy, {
    weight: 400,
    size: 22,
    color: C.inkMute,
  });
}

function drawColumn(
  g: Ctx,
  row: MotionRow,
  index: number,
  vs: { from: ViewState; to: ViewState; progress: number },
  data: MotionSceneData,
) {
  const x = COL_X[index];
  fillRound(g, x, 352, 54, 54, 13, row.tile.bg);
  text(g, row.tile.label, x + 27, 380, {
    weight: 600,
    size: 24,
    family: DISPLAY,
    color: row.tile.fg,
    align: "center",
    baseline: "middle",
  });
  text(g, row.name, x + 68, 381, {
    weight: 600,
    size: 27,
    family: DISPLAY,
    color: C.ink,
  });
  text(g, row.product, x + 68, 410, {
    weight: 400,
    size: 21,
    color: C.inkMute,
  });

  // The catch stays on the card in every view, before the flattering figure.
  drawWarningIcon(g, x + 11, 459, 9, C.catch);
  text(g, row.risk, x + 28, 468, {
    weight: 600,
    size: 27,
    family: DISPLAY,
    color: C.catch,
  });

  g.fillStyle = C.lineSoft;
  g.fillRect(x, 490, COL_W, 1);

  g.save();
  g.beginPath();
  g.rect(x, FIG.y, COL_W, FIG.h);
  g.clip();
  if (vs.progress < 1) drawFigure(g, row, x, vs.from, -vs.progress * FIG.h, data);
  drawFigure(g, row, x, vs.to, (1 - vs.progress) * FIG.h, data);
  g.restore();
}

function deltaText(view: ViewState, data: MotionSceneData): string | null {
  if (view === 0) return data.differences.monthly;
  if (view === 1) return data.differences.annual;
  return null;
}

function drawDelta(
  g: Ctx,
  vs: { from: ViewState; to: ViewState; progress: number },
  data: MotionSceneData,
) {
  const oldText = deltaText(vs.from, data);
  const newText = deltaText(vs.to, data);
  const p = vs.progress;
  g.save();
  g.beginPath();
  g.rect(DELTA.x, DELTA.y, DELTA.w, DELTA.h);
  g.clip();
  setFont(g, 500, 23, SANS);
  g.fillStyle = C.accent;
  g.textAlign = "left";
  g.textBaseline = "middle";
  const mid = DELTA.y + DELTA.h / 2;
  if (oldText && p < 1) g.fillText(oldText, DELTA.x, mid - p * DELTA.h);
  if (newText) g.fillText(newText, DELTA.x, mid + (1 - p) * DELTA.h);
  g.restore();
}

function drawPanel(g: Ctx, t: number, data: MotionSceneData) {
  const { x, y, w, h } = PANEL;
  g.save();
  g.shadowColor = "rgba(37, 72, 155, 0.10)";
  g.shadowBlur = 38;
  g.shadowOffsetY = 12;
  fillRound(g, x, y, w, h, 24, C.surface);
  g.restore();
  strokeRound(g, x, y, w, h, 24, C.line, 1.2);

  const vs = viewAt(t);
  drawTabs(g, t);
  text(g, data.inputs, 1788, TAB_CY + 7, {
    weight: 400,
    size: 20,
    color: C.inkMute,
    align: "right",
  });

  fillRound(g, 828, 264, 960, 58, 12, C.catchSoft);
  drawWarningIcon(g, 856, 293, 11, C.catch);
  text(g, `The catch · ${data.riskLabel}`, 884, 300, {
    weight: 600,
    size: 22,
    color: C.catch,
  });

  const hover = hoverAt(t);
  if (hover.opacity > 0.001) {
    const hx = COL_X[0] - 8 + (COL_X[1] - COL_X[0]) * hover.pos;
    g.save();
    g.globalAlpha = hover.opacity;
    fillRound(g, hx, 336, COL_W + 16, 368, 16, C.accentSoft);
    strokeRound(g, hx, 336, COL_W + 16, 368, 16, withAlpha(C.accent, 0.16), 1.5);
    g.restore();
  }

  g.fillStyle = C.line;
  g.fillRect(DIVIDER_X, 356, 1, 338);

  data.rows.forEach((row, i) => drawColumn(g, row, i, vs, data));

  drawDelta(g, vs, data);

  fillRound(g, 828, 782, 960, 60, 12, C.accentFill);
  g.save();
  setFont(g, 600, 23, SANS);
  const labelWidth = g.measureText(data.action).width;
  const groupWidth = labelWidth + 14 + 22;
  const startX = 828 + (960 - groupWidth) / 2;
  g.fillStyle = C.surface;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(data.action, startX, 813);
  drawArrowRight(g, startX + labelWidth + 14, 813, 22, C.surface, 2.6);
  g.restore();
}

const CURSOR_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, 17.5],
  [4.4, 13.6],
  [7.4, 20.2],
  [10.3, 18.9],
  [7.4, 12.5],
  [12.9, 12.5],
];

function cursorAlpha(t: number) {
  // Hide the scripted cursor while the reader takes in the catch during the
  // long hold, then bring it back before it travels to Monthly. Both ends of
  // the loop stay fully visible.
  const hidden = smoothStep(t, 13.25, 13.8) * (1 - smoothStep(t, 16.3, 16.8));
  return 1 - hidden;
}

function drawCursor(g: Ctx, t: number) {
  const alpha = cursorAlpha(t);
  if (alpha <= 0.001) return;
  const pos = cursorAt(t);
  const press = Math.max(
    pressPulse(t, CLICK.annual),
    pressPulse(t, CLICK.catch),
    pressPulse(t, CLICK.monthly),
  );
  const scale = 1.08 * (1 - 0.1 * press);
  g.save();
  g.globalAlpha = alpha;
  g.translate(pos.x, pos.y);
  g.scale(scale, scale);
  g.beginPath();
  CURSOR_POINTS.forEach(([px, py], i) => {
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  });
  g.closePath();
  g.save();
  g.shadowColor = "rgba(40, 46, 62, 0.28)";
  g.shadowBlur = 6;
  g.shadowOffsetY = 2;
  g.fillStyle = C.surface;
  g.fill();
  g.restore();
  g.strokeStyle = C.ink;
  g.lineWidth = 1.5;
  g.lineJoin = "round";
  g.stroke();
  g.restore();
}

function drawScene(g: Ctx, t: number, data: MotionSceneData) {
  g.fillStyle = C.canvas;
  g.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  drawMast(g);
  drawIntro(g, data);
  drawPanel(g, t, data);
  drawCursor(g, t);
}

/**
 * Synchronous draw of the scene at `seconds` into any canvas. Resets the
 * transform first, fits the 16:9 scene inside the target at the target's own
 * resolution, and leaves transparent letterbox bars when the ratio differs.
 */
export function paintScene(target: HTMLCanvasElement, seconds: number, data: MotionSceneData) {
  const g = target.getContext("2d");
  if (!g) return;
  g.save();
  try {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, target.width, target.height);
    const scale = Math.min(target.width / SCENE_WIDTH, target.height / SCENE_HEIGHT);
    const offsetX = (target.width - SCENE_WIDTH * scale) / 2;
    const offsetY = (target.height - SCENE_HEIGHT * scale) / 2;
    g.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    const wrapped = ((seconds % SCENE_DURATION) + SCENE_DURATION) % SCENE_DURATION;
    drawScene(g, wrapped, data);
  } finally {
    g.restore();
  }
}
