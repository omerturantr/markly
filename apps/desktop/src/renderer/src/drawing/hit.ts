import type { DrawElement } from './model';

/** Distance from point p to segment ab. */
export function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** True if a circle of `radius` at (x, y) touches the element's visible ink. */
export function hitTest(el: DrawElement, x: number, y: number, radius: number): boolean {
  switch (el.kind) {
    case 'stroke': {
      const reach = radius + (el.highlighter ? el.width * 1.5 : el.width / 2);
      const pts = el.points;
      if (pts.length === 1) {
        const [px, py] = pts[0] as readonly [number, number, number];
        return Math.hypot(x - px, y - py) <= reach;
      }
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1] as readonly [number, number, number];
        const [bx, by] = pts[i] as readonly [number, number, number];
        if (distToSegment(x, y, ax, ay, bx, by) <= reach) return true;
      }
      return false;
    }
    case 'line':
    case 'arrow':
      return distToSegment(x, y, el.x1, el.y1, el.x2, el.y2) <= radius + el.width / 2 + 2;
    case 'rectangle': {
      const reach = radius + el.width / 2 + 2;
      const { x1, y1, x2, y2 } = el;
      return (
        distToSegment(x, y, x1, y1, x2, y1) <= reach ||
        distToSegment(x, y, x2, y1, x2, y2) <= reach ||
        distToSegment(x, y, x2, y2, x1, y2) <= reach ||
        distToSegment(x, y, x1, y2, x1, y1) <= reach
      );
    }
    case 'ellipse': {
      const cx = (el.x1 + el.x2) / 2;
      const cy = (el.y1 + el.y2) / 2;
      const rx = Math.abs(el.x2 - el.x1) / 2;
      const ry = Math.abs(el.y2 - el.y1) / 2;
      const reach = radius + el.width / 2 + 2;
      const steps = 72;
      let prevX = cx + rx;
      let prevY = cy;
      for (let i = 1; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const nx = cx + Math.cos(a) * rx;
        const ny = cy + Math.sin(a) * ry;
        if (distToSegment(x, y, prevX, prevY, nx, ny) <= reach) return true;
        prevX = nx;
        prevY = ny;
      }
      return false;
    }
    case 'text':
      return (
        x >= el.x - radius &&
        x <= el.x + el.w + radius &&
        y >= el.y - radius &&
        y <= el.y + el.h + radius
      );
    case 'marker':
      return Math.hypot(x - el.x, y - el.y) <= el.radius + radius;
    case 'erase':
      return false;
  }
}
