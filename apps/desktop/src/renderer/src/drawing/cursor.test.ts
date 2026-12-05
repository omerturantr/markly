import { describe, expect, it } from 'vitest';
import { DEFAULT_TOOL_STATE, STROKE_WIDTHS } from '@markly/shared';
import { drawCursor } from './cursor';

const pen = (width: number) => ({ ...DEFAULT_TOOL_STATE, tool: 'pen' as const, width });

describe('drawCursor', () => {
  it('keeps the + crosshair at the thinnest pen width', () => {
    expect(drawCursor(pen(STROKE_WIDTHS[0]))).toBeNull();
  });
  it('shows a dot sized to the pen width otherwise', () => {
    const small = drawCursor(pen(4));
    const large = drawCursor(pen(22));
    expect(small).toContain('url("data:image/svg+xml');
    expect(small).toContain(encodeURIComponent('width="8"'));
    expect(large).toContain(encodeURIComponent('width="26"'));
  });
  it('uses the current color', () => {
    expect(drawCursor({ ...pen(8), color: '#0a84ff' })).toContain(encodeURIComponent('#0a84ff'));
  });
  it('leaves shape tools on the crosshair', () => {
    expect(drawCursor({ ...pen(8), tool: 'rectangle' })).toBeNull();
  });
});
