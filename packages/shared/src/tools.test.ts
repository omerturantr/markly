import { describe, expect, it } from 'vitest';
import { applyToolPatch, DEFAULT_TOOL_STATE } from './tools';

describe('applyToolPatch', () => {
  it('accepts valid values', () => {
    expect(
      applyToolPatch(DEFAULT_TOOL_STATE, { color: '#00FF00', width: 8, tool: 'arrow' }),
    ).toMatchObject({
      color: '#00ff00',
      width: 8,
      tool: 'arrow',
    });
  });
  it('rejects invalid values', () => {
    const next = applyToolPatch(DEFAULT_TOOL_STATE, {
      color: 'red; drop',
      width: Number.NaN,
      tool: 'laser' as never,
    });
    expect(next).toEqual(DEFAULT_TOOL_STATE);
  });
  it('clamps width', () => {
    expect(applyToolPatch(DEFAULT_TOOL_STATE, { width: 500 }).width).toBe(64);
  });
});
