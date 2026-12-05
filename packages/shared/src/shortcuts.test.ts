import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHORTCUTS,
  findShortcutConflicts,
  formatAccelerator,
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
      eraser: { global: 'Ctrl+Shift+D', key: 'E' },
    });
    expect(findShortcutConflicts(map, 'win32')).toEqual([
      { kind: 'global', actions: ['pen', 'eraser'], accelerator: 'ctrl+shift+d' },
    ]);
  });
  it('checks draw-mode keys separately from global ones', () => {
    const map = mergeShortcuts({ eraser: { global: '', key: 'P' } });
    expect(findShortcutConflicts(map, 'win32')).toEqual([
      { kind: 'key', actions: ['pen', 'eraser'], accelerator: 'p' },
    ]);
  });
});

describe('validateGlobalAccelerator', () => {
  it('rejects shortcuts that would block typing', () => {
    expect(validateGlobalAccelerator('Shift+Z')).not.toBeNull();
    expect(validateGlobalAccelerator('Z')).not.toBeNull();
  });
  it('accepts modifier combos and function keys', () => {
    expect(validateGlobalAccelerator('Ctrl+Shift+H')).toBeNull();
    expect(validateGlobalAccelerator('F9')).toBeNull();
    expect(validateGlobalAccelerator('')).toBeNull();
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
    expect(formatAccelerator('CommandOrControl+Shift+D', 'darwin')).toBe('⌘⇧D');
  });
});
