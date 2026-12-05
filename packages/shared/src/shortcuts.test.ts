import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHORTCUTS,
  findShortcutConflicts,
  formatAccelerator,
  globalAcceleratorWarning,
  keyEventToAccelerator,
  mergeShortcuts,
  normalizeAccelerator,
  validateGlobalAccelerator,
} from './shortcuts';

const ev = (
  code: string,
  mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {},
) => ({
  key: '',
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('normalizeAccelerator', () => {
  it('ignores modifier order, case and aliases', () => {
    expect(normalizeAccelerator('Shift+Control+d')).toBe(normalizeAccelerator('Ctrl+Shift+D'));
    expect(normalizeAccelerator('Esc')).toBe(normalizeAccelerator('Escape'));
  });
  it('resolves CommandOrControl per platform', () => {
    expect(normalizeAccelerator('CommandOrControl+Z', 'win32')).toBe(
      normalizeAccelerator('Ctrl+Z'),
    );
    expect(normalizeAccelerator('CommandOrControl+Z', 'darwin')).toBe(
      normalizeAccelerator('Command+Z'),
    );
  });
});

describe('findShortcutConflicts', () => {
  it('finds no conflicts in the defaults', () => {
    expect(findShortcutConflicts(DEFAULT_SHORTCUTS, 'win32')).toEqual([]);
    expect(findShortcutConflicts(DEFAULT_SHORTCUTS, 'darwin')).toEqual([]);
  });
  it('reports actions that share a global accelerator', () => {
    const map = mergeShortcuts({
      ...DEFAULT_SHORTCUTS,
      eraser: { global: 'Shift+Z', key: 'E' },
    });
    expect(findShortcutConflicts(map, 'win32')).toEqual([
      { kind: 'global', actions: ['pen', 'eraser'], accelerator: 'shift+z' },
    ]);
  });
  it('treats CommandOrControl and Ctrl as the same on Windows', () => {
    const map = mergeShortcuts({ marker: { global: 'Ctrl+Shift+H', key: 'N' } });
    expect(findShortcutConflicts(map, 'win32')[0]?.actions).toEqual(['highlighter', 'marker']);
  });
  it('checks draw-mode keys separately from global ones', () => {
    const map = mergeShortcuts({ eraser: { global: '', key: 'P' } });
    expect(findShortcutConflicts(map, 'win32')).toEqual([
      { kind: 'key', actions: ['pen', 'eraser'], accelerator: 'p' },
    ]);
  });
});

describe('validateGlobalAccelerator', () => {
  it('rejects a bare key', () => {
    expect(validateGlobalAccelerator('Z')).not.toBeNull();
  });
  it('accepts modifier combos, Shift combos and function keys', () => {
    expect(validateGlobalAccelerator('Ctrl+Shift+H')).toBeNull();
    expect(validateGlobalAccelerator('Shift+Z')).toBeNull();
    expect(validateGlobalAccelerator('F9')).toBeNull();
    expect(validateGlobalAccelerator('')).toBeNull();
  });
});

describe('globalAcceleratorWarning', () => {
  it('warns about Shift + character keys only', () => {
    expect(globalAcceleratorWarning('Shift+Z')).toContain('capital Z');
    expect(globalAcceleratorWarning('Ctrl+Shift+Z')).toBeNull();
    expect(globalAcceleratorWarning('Shift+F9')).toBeNull();
  });
  it('defaults are all valid', () => {
    for (const { global } of Object.values(DEFAULT_SHORTCUTS))
      expect(validateGlobalAccelerator(global)).toBeNull();
  });
});

describe('keyEventToAccelerator', () => {
  it('uses physical keys and platform modifiers', () => {
    expect(keyEventToAccelerator(ev('KeyD', { ctrlKey: true, shiftKey: true }), 'win32')).toBe(
      'Ctrl+Shift+D',
    );
    expect(keyEventToAccelerator(ev('KeyZ', { metaKey: true }), 'darwin')).toBe('Command+Z');
    expect(keyEventToAccelerator(ev('Escape'), 'linux')).toBe('Escape');
    expect(keyEventToAccelerator(ev('Digit3'), 'win32')).toBe('3');
  });
  it('returns null for modifier-only presses', () => {
    expect(keyEventToAccelerator(ev('ShiftLeft', { shiftKey: true }), 'win32')).toBeNull();
  });
});

describe('mergeShortcuts', () => {
  it('fills missing actions and ignores junk', () => {
    const merged = mergeShortcuts({ pen: { global: 'F8', key: 'P' }, bogus: { global: 'x' } });
    expect(merged.pen.global).toBe('F8');
    expect(merged.eraser).toEqual(DEFAULT_SHORTCUTS.eraser);
    expect('bogus' in merged).toBe(false);
  });
});

describe('formatAccelerator', () => {
  it('formats per platform', () => {
    expect(formatAccelerator('CommandOrControl+Shift+D', 'win32')).toBe('Ctrl+Shift+D');
    expect(formatAccelerator('Shift+Z', 'win32')).toBe('Shift+Z');
    expect(formatAccelerator('CommandOrControl+Shift+D', 'darwin')).toBe('⌘⇧D');
  });
});
