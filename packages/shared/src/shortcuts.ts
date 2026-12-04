export type ShortcutAction = 'toggleDraw' | 'toggleClickThrough' | 'clearAll';

export type ShortcutMap = Record<ShortcutAction, string>;

/** Electron accelerators. CommandOrControl = Cmd on macOS, Ctrl elsewhere. */
export const DEFAULT_SHORTCUTS: ShortcutMap = {
  toggleDraw: 'CommandOrControl+Shift+D',
  toggleClickThrough: 'CommandOrControl+Shift+C',
  clearAll: 'CommandOrControl+Shift+X',
};

const MODIFIER_ALIASES: Record<string, string> = {
  commandorcontrol: 'cmdorctrl',
  cmdorctrl: 'cmdorctrl',
  control: 'ctrl',
  ctrl: 'ctrl',
  command: 'cmd',
  cmd: 'cmd',
  option: 'alt',
  alt: 'alt',
  shift: 'shift',
  super: 'super',
  meta: 'super',
};

/** Canonical form so "Shift+Ctrl+d" and "Control+Shift+D" compare equal. */
export function normalizeAccelerator(accelerator: string): string {
  const parts = accelerator
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const key = parts.pop() ?? '';
  const mods = [...new Set(parts.map((m) => MODIFIER_ALIASES[m] ?? m))].sort();
  return [...mods, key].join('+');
}

/** Groups of actions that share the same accelerator. */
export function findShortcutConflicts(map: Partial<ShortcutMap>): ShortcutAction[][] {
  const byKey = new Map<string, ShortcutAction[]>();
  for (const [action, accel] of Object.entries(map) as [ShortcutAction, string][]) {
    if (!accel) continue;
    const key = normalizeAccelerator(accel);
    byKey.set(key, [...(byKey.get(key) ?? []), action]);
  }
  return [...byKey.values()].filter((group) => group.length > 1);
}
