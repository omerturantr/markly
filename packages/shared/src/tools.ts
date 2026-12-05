export type DrawMode = 'draw' | 'click-through';

export const TOOL_IDS = [
  'pen',
  'highlighter',
  'eraser',
  'line',
  'arrow',
  'rectangle',
  'ellipse',
  'text',
  'marker',
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export const TOOL_LABELS: Record<ToolId, string> = {
  pen: 'Pen',
  highlighter: 'Highlighter',
  eraser: 'Eraser',
  line: 'Line',
  arrow: 'Arrow',
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  text: 'Text',
  marker: 'Numbered marker',
};

export type BoardMode = 'off' | 'white' | 'black';

export interface ToolState {
  tool: ToolId;
  color: string;
  width: number;
}

/** 8 presets, mapped to keys 1–8. */
export const PRESET_COLORS = [
  '#ff3b30', // red
  '#ff9500', // orange
  '#ffcc00', // yellow
  '#34c759', // green
  '#0a84ff', // blue
  '#af52de', // purple
  '#ffffff', // white
  '#111111', // black
] as const;

export const STROKE_WIDTHS = [2, 4, 8, 14, 22] as const;

export const DEFAULT_TOOL_STATE: ToolState = {
  tool: 'pen',
  color: PRESET_COLORS[0],
  width: STROKE_WIDTHS[1],
};

const HEX = /^#[0-9a-f]{6}$/i;

export function isToolId(value: unknown): value is ToolId {
  return typeof value === 'string' && (TOOL_IDS as readonly string[]).includes(value);
}

/** Merge a partial update into the current tool state, rejecting invalid values. */
export function applyToolPatch(current: ToolState, patch: Partial<ToolState>): ToolState {
  const next = { ...current };
  if (isToolId(patch.tool)) next.tool = patch.tool;
  if (typeof patch.color === 'string' && HEX.test(patch.color))
    next.color = patch.color.toLowerCase();
  if (typeof patch.width === 'number' && Number.isFinite(patch.width))
    next.width = Math.min(64, Math.max(1, Math.round(patch.width)));
  return next;
}

/** Font size used by the text tool for a given stroke width. */
export function fontSizeForWidth(width: number): number {
  return Math.round(14 + width * 2);
}

export const BOARD_CYCLE: Record<BoardMode, BoardMode> = {
  off: 'white',
  white: 'black',
  black: 'off',
};
