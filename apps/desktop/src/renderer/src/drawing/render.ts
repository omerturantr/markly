import { getStroke } from 'perfect-freehand';
import type {
  DrawElement,
  EraseElement,
  MarkerElement,
  Point,
  ShapeElement,
  StrokeElement,
  TextElement,
} from './model';

export const TEXT_FONT = '600 {size}px system-ui, -apple-system, "Segoe UI", sans-serif';
export const TEXT_LINE_HEIGHT = 1.25;
const HIGHLIGHTER_ALPHA = 0.38;

export function textFont(size: number): string {
  return TEXT_FONT.replace('{size}', String(size));
}

/** Converts perfect-freehand's outline polygon into a smooth closed Path2D. */
export function outlineToPath(outline: number[][]): Path2D {
  const path = new Path2D();
  const n = outline.length;
  if (n < 2) return path;
  const first = outline[0] as [number, number];
  path.moveTo(first[0], first[1]);
  for (let i = 0; i < n; i++) {
    const [x0, y0] = outline[i] as [number, number];
    const [x1, y1] = outline[(i + 1) % n] as [number, number];
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  path.closePath();
  return path;
}

export function highlighterSize(width: number): number {
  return Math.max(12, width * 3);
}

function strokeOutline(el: StrokeElement, complete: boolean): number[][] {
  if (el.highlighter) {
    return getStroke(el.points as unknown as number[][], {
      size: highlighterSize(el.width),
      thinning: 0,
      smoothing: 0.6,
      streamline: 0.5,
      simulatePressure: false,
      last: complete,
    });
  }
  // Mouse/trackpad input has no real pressure; simulate it from velocity then.
  const hasPressure = el.points.some(([, , p]) => p !== 0.5 && p > 0);
  return getStroke(el.points as unknown as number[][], {
    size: el.width,
    thinning: hasPressure ? 0.6 : 0.3,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: !hasPressure,
    last: complete,
  });
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  el: StrokeElement,
  complete = true,
): void {
  if (el.points.length === 0) return;
  ctx.save();
  ctx.fillStyle = el.color;
  if (el.highlighter) ctx.globalAlpha = HIGHLIGHTER_ALPHA;
  if (el.points.length === 1) {
    const [x, y] = el.points[0] as Point;
    const r = (el.highlighter ? highlighterSize(el.width) : el.width) / 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fill(outlineToPath(strokeOutline(el, complete)));
  }
  ctx.restore();
}

function drawShape(ctx: CanvasRenderingContext2D, el: ShapeElement): void {
  ctx.save();
  ctx.strokeStyle = el.color;
  ctx.fillStyle = el.color;
  ctx.lineWidth = el.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const { x1, y1, x2, y2 } = el;
  ctx.beginPath();
  switch (el.kind) {
    case 'line':
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      break;
    case 'arrow': {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const len = Math.hypot(x2 - x1, y2 - y1);
      const head = Math.min(len * 0.6, Math.max(14, el.width * 4));
      const spread = Math.PI / 7;
      // Stop the shaft inside the head so the round cap doesn't poke through the tip.
      const shaft = Math.max(0, len - head * 0.6);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(angle) * shaft, y1 + Math.sin(angle) * shaft);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(angle - spread) * head, y2 - Math.sin(angle - spread) * head);
      ctx.lineTo(x2 - Math.cos(angle + spread) * head, y2 - Math.sin(angle + spread) * head);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'rectangle':
      ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      ctx.stroke();
      break;
    case 'ellipse':
      ctx.ellipse(
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        Math.abs(x2 - x1) / 2,
        Math.abs(y2 - y1) / 2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      break;
  }
  ctx.restore();
}

function drawText(ctx: CanvasRenderingContext2D, el: TextElement): void {
  ctx.save();
  ctx.font = textFont(el.fontSize);
  ctx.textBaseline = 'top';
  ctx.fillStyle = el.color;
  // A soft shadow keeps text readable on busy backgrounds.
  ctx.shadowColor = isLight(el.color) ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.6)';
  ctx.shadowBlur = 3;
  el.text.split('\n').forEach((line, i) => {
    ctx.fillText(line, el.x, el.y + i * el.fontSize * TEXT_LINE_HEIGHT);
  });
  ctx.restore();
}

function drawMarker(ctx: CanvasRenderingContext2D, el: MarkerElement): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(el.x, el.y, el.radius, 0, Math.PI * 2);
  ctx.fillStyle = el.color;
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.stroke();
  ctx.fillStyle = isLight(el.color) ? '#111' : '#fff';
  ctx.font = `700 ${Math.round(el.radius * (el.n > 9 ? 0.95 : 1.15))}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(el.n), el.x, el.y + el.radius * 0.05);
  ctx.restore();
}

export function drawElement(ctx: CanvasRenderingContext2D, el: DrawElement, complete = true): void {
  switch (el.kind) {
    case 'stroke':
      drawStroke(ctx, el, complete);
      break;
    case 'line':
    case 'arrow':
    case 'rectangle':
    case 'ellipse':
      drawShape(ctx, el);
      break;
    case 'text':
      drawText(ctx, el);
      break;
    case 'marker':
      drawMarker(ctx, el);
      break;
    case 'erase':
      drawErase(ctx, el);
      break;
  }
}

/** Cuts the erase path out of whatever is already on the canvas. */
export function drawErase(ctx: CanvasRenderingContext2D, el: EraseElement, from = 0): void {
  const pts = el.points;
  if (pts.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#000';
  ctx.lineWidth = el.radius * 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const start = Math.max(0, from - 1);
  const first = pts[start] as [number, number];
  if (pts.length - start === 1) {
    ctx.beginPath();
    ctx.arc(first[0], first[1], el.radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(first[0], first[1]);
    for (let i = start + 1; i < pts.length; i++) {
      const [x, y] = pts[i] as [number, number];
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Measures multi-line text for hit testing. */
export function measureText(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
): { w: number; h: number } {
  ctx.save();
  ctx.font = textFont(fontSize);
  const lines = text.split('\n');
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
  ctx.restore();
  return { w, h: lines.length * fontSize * TEXT_LINE_HEIGHT };
}

export function isLight(hex: string): boolean {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}
