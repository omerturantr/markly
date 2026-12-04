import { getStroke } from 'perfect-freehand';
import type { DrawElement, Point, StrokeElement } from './model';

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

export function strokeOutline(points: Point[], width: number, complete: boolean): number[][] {
  // Mouse/trackpad input has no real pressure; simulate it from velocity then.
  const hasPressure = points.some(([, , p]) => p !== 0.5 && p > 0);
  return getStroke(points as unknown as number[][], {
    size: width,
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
  ctx.fillStyle = el.color;
  if (el.points.length === 1) {
    const [x, y] = el.points[0] as Point;
    ctx.beginPath();
    ctx.arc(x, y, el.width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fill(outlineToPath(strokeOutline(el.points, el.width, complete)));
}

export function drawElement(ctx: CanvasRenderingContext2D, el: DrawElement): void {
  switch (el.kind) {
    case 'stroke':
      drawStroke(ctx, el);
      break;
  }
}
