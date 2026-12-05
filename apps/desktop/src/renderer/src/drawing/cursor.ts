import { STROKE_WIDTHS, type ToolState } from '@markly/shared';
import { highlighterSize } from './render';

const SMALLEST = STROKE_WIDTHS[0];

/**
 * CSS cursor for the current tool: pen and highlighter show a dot the size of the line they
 * draw (in the current color), except at the thinnest width where a precise + is more useful.
 * Returns null to keep the default crosshair.
 */
export function drawCursor(tool: ToolState): string | null {
  if (tool.tool !== 'pen' && tool.tool !== 'highlighter') return null;
  if (tool.tool === 'pen' && tool.width <= SMALLEST) return null;

  const diameter = tool.tool === 'highlighter' ? highlighterSize(tool.width) : tool.width;
  const d = Math.max(3, Math.min(120, diameter));
  // 2px of padding on each side for the contrast rings.
  const size = Math.ceil(d + 4);
  const c = size / 2;
  const opacity = tool.tool === 'highlighter' ? 0.45 : 1;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<circle cx="${c}" cy="${c}" r="${d / 2 + 1}" fill="none" stroke="rgba(0,0,0,0.55)" stroke-width="1"/>` +
    `<circle cx="${c}" cy="${c}" r="${d / 2}" fill="${tool.color}" fill-opacity="${opacity}" stroke="#fff" stroke-width="1"/>` +
    `</svg>`;
  const hotspot = Math.floor(c);
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspot} ${hotspot}, crosshair`;
}
