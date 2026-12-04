export type DrawMode = 'draw' | 'click-through';

export type ToolId = 'pen';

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

/** Merge a partial update into the current tool state, rejecting invalid values. */
export function applyToolPatch(current: ToolState, patch: Partial<ToolState>): ToolState {
  const next = { ...current };
  if (patch.tool === 'pen') next.tool = patch.tool;
  if (typeof patch.color === 'string' && HEX.test(patch.color))
    next.color = patch.color.toLowerCase();
  if (typeof patch.width === 'number' && Number.isFinite(patch.width))
    next.width = Math.min(64, Math.max(1, Math.round(patch.width)));
  return next;
}
