import { describe, expect, it } from 'vitest';
import { DEFAULT_SHORTCUTS, findShortcutConflicts, normalizeAccelerator } from './shortcuts';

describe('normalizeAccelerator', () => {
  it('ignores modifier order, case and aliases', () => {
    expect(normalizeAccelerator('Shift+Control+d')).toBe(normalizeAccelerator('Ctrl+Shift+D'));
    expect(normalizeAccelerator('CommandOrControl+Shift+X')).toBe(
      normalizeAccelerator('Shift+CmdOrCtrl+x'),
    );
  });
});

describe('findShortcutConflicts', () => {
  it('finds no conflicts in the defaults', () => {
    expect(findShortcutConflicts(DEFAULT_SHORTCUTS)).toEqual([]);
  });
  it('reports actions that share an accelerator', () => {
    const conflicts = findShortcutConflicts({
      ...DEFAULT_SHORTCUTS,
      clearAll: 'Shift+CmdOrCtrl+d',
    });
    expect(conflicts).toEqual([['toggleDraw', 'clearAll']]);
  });
});
