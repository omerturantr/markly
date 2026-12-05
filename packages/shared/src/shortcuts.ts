import { TOOL_IDS, TOOL_LABELS, type ToolId } from './tools';

/** Everything a shortcut can trigger. Tool actions select the tool and enter draw mode. */
export type ActionId =
  ToolId | 'cursor' | 'hideShow' | 'undo' | 'redo' | 'clearAll' | 'whiteboard' | 'toolbar' | 'quit';

export const ACTION_IDS: readonly ActionId[] = [
  ...TOOL_IDS,
  'cursor',
  'undo',
  'redo',
  'clearAll',
  'whiteboard',
  'hideShow',
  'toolbar',
  'quit',
];

export const ACTION_LABELS: Record<ActionId, string> = {
  ...TOOL_LABELS,
  cursor: 'Cursor (click through, keep drawings)',
  hideShow: 'Hide / show drawings',
  undo: 'Undo',
  redo: 'Redo',
  clearAll: 'Clear all',
  whiteboard: 'Whiteboard / blackboard',
  toolbar: 'Hide to tray / show toolbar',
  quit: 'Exit Markly',
};

export interface ShortcutBinding {
  /** System-wide accelerator (works in any app). Empty = none. */
  global: string;
  /** Key that works while Markly is in draw mode. Empty = none. */
  key: string;
}

export type ShortcutMap = Record<ActionId, ShortcutBinding>;

/**
 * Defaults follow Screen Marker & Recorder's layout so its users feel at home.
 * Every action also gets a key that only works while drawing.
 */
export const DEFAULT_SHORTCUTS: ShortcutMap = {
  pen: { global: 'Shift+Z', key: 'P' },
  highlighter: { global: 'CommandOrControl+Shift+H', key: 'H' },
  eraser: { global: 'Shift+X', key: 'E' },
  line: { global: 'CommandOrControl+Shift+L', key: 'L' },
  arrow: { global: 'CommandOrControl+Shift+A', key: 'A' },
  rectangle: { global: 'CommandOrControl+Shift+R', key: 'R' },
  ellipse: { global: 'CommandOrControl+Shift+C', key: 'O' },
  text: { global: 'CommandOrControl+Shift+T', key: 'T' },
  marker: { global: '', key: 'N' },
  cursor: { global: 'Shift+A', key: 'Escape' },
  undo: { global: 'Shift+S', key: 'CommandOrControl+Z' },
  redo: { global: '', key: 'CommandOrControl+Y' },
  clearAll: { global: 'Shift+C', key: 'Delete' },
  whiteboard: { global: 'Shift+F', key: 'W' },
  hideShow: { global: 'CommandOrControl+Shift+M', key: '' },
  toolbar: { global: 'CommandOrControl+Shift+I', key: '' },
  quit: { global: 'CommandOrControl+Shift+X', key: '' },
};

/** Bump when DEFAULT_SHORTCUTS changes in a way existing installs should adopt. */
export const SHORTCUTS_VERSION = 2;

const MODIFIER_ALIASES: Record<string, string> = {
  commandorcontrol: 'cmdorctrl',
  cmdorctrl: 'cmdorctrl',
  control: 'ctrl',
  ctrl: 'ctrl',
  command: 'cmd',
  cmd: 'cmd',
  option: 'alt',
  alt: 'alt',
  altgr: 'altgr',
  shift: 'shift',
  super: 'super',
  meta: 'super',
};

const KEY_ALIASES: Record<string, string> = {
  esc: 'escape',
  return: 'enter',
  del: 'delete',
  up: 'up',
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
};

export const MODIFIER_NAMES = new Set(Object.keys(MODIFIER_ALIASES));

/**
 * Canonical form so "Shift+Ctrl+d" and "Control+Shift+D" compare equal.
 * With a platform, CommandOrControl resolves to cmd (macOS) or ctrl (others).
 */
export function normalizeAccelerator(accelerator: string, platform?: string): string {
  if (!accelerator.trim()) return '';
  const parts = accelerator
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const rawKey = parts.pop() ?? '';
  const key = KEY_ALIASES[rawKey] ?? rawKey;
  const mods = parts.map((m) => {
    const alias = MODIFIER_ALIASES[m] ?? m;
    if (alias === 'cmdorctrl' && platform) return platform === 'darwin' ? 'cmd' : 'ctrl';
    if (alias === 'super' && platform === 'darwin') return 'cmd';
    return alias;
  });
  return [...[...new Set(mods)].sort(), key].join('+');
}

export interface ShortcutConflict {
  kind: 'global' | 'key';
  actions: ActionId[];
  accelerator: string;
}

/** Actions that share the same accelerator (separately for global and draw-mode keys). */
export function findShortcutConflicts(
  map: Partial<ShortcutMap>,
  platform?: string,
): ShortcutConflict[] {
  const result: ShortcutConflict[] = [];
  for (const kind of ['global', 'key'] as const) {
    const byKey = new Map<string, ActionId[]>();
    for (const action of ACTION_IDS) {
      const accel = map[action]?.[kind];
      if (!accel) continue;
      const norm = normalizeAccelerator(accel, platform);
      byKey.set(norm, [...(byKey.get(norm) ?? []), action]);
    }
    for (const [accelerator, actions] of byKey)
      if (actions.length > 1) result.push({ kind, actions, accelerator });
  }
  return result;
}

const FUNCTION_KEY = /^f([1-9]|1[0-9]|2[0-4])$/;

/** Why an accelerator can't be used as a global shortcut, or null if it's fine. */
export function validateGlobalAccelerator(accelerator: string): string | null {
  if (!accelerator) return null;
  const parts = normalizeAccelerator(accelerator).split('+');
  const key = parts.pop() ?? '';
  if (!key || MODIFIER_NAMES.has(key)) return 'Add a key, not only modifiers.';
  if (parts.length === 0 && !FUNCTION_KEY.test(key))
    return 'A global shortcut needs a modifier (Ctrl, Alt, Shift or ⌘), otherwise you could not type that key anywhere.';
  return null;
}

/**
 * A soft warning for global shortcuts that are allowed but have a side effect:
 * Shift + a character key means that capital letter/symbol can't be typed in other apps.
 */
export function globalAcceleratorWarning(accelerator: string): string | null {
  if (!accelerator) return null;
  const parts = normalizeAccelerator(accelerator).split('+');
  const key = parts.pop() ?? '';
  if (parts.length === 1 && parts[0] === 'shift' && !FUNCTION_KEY.test(key) && key.length === 1)
    return `While Markly runs, typing a capital ${key.toUpperCase()} in other apps triggers this instead.`;
  return null;
}

/** Fill missing actions with defaults and drop unknown ones (settings from older versions). */
export function mergeShortcuts(stored: unknown): ShortcutMap {
  const out = structuredClone(DEFAULT_SHORTCUTS);
  if (!stored || typeof stored !== 'object') return out;
  for (const action of ACTION_IDS) {
    const value = (stored as Record<string, unknown>)[action];
    if (value && typeof value === 'object') {
      const { global, key } = value as Partial<ShortcutBinding>;
      if (typeof global === 'string') out[action].global = global;
      if (typeof key === 'string') out[action].key = key;
    }
  }
  return out;
}

export interface KeyLike {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

const CODE_KEYS: Record<string, string> = {
  Space: 'Space',
  Enter: 'Enter',
  NumpadEnter: 'Enter',
  Escape: 'Escape',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Tab: 'Tab',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`',
};

/**
 * Turns a keyboard event into an Electron accelerator, using the physical key (`code`)
 * so shortcuts work the same on every keyboard layout (e.g. Turkish Q/F).
 * Returns null while only modifiers are held.
 */
export function keyEventToAccelerator(e: KeyLike, platform: string): string | null {
  let key: string | undefined;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
  else if (/^Numpad[0-9]$/.test(e.code)) key = `num${e.code.slice(6)}`;
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.code)) key = e.code;
  else key = CODE_KEYS[e.code];
  if (!key) return null;
  const mods: string[] = [];
  if (platform === 'darwin') {
    if (e.metaKey) mods.push('Command');
    if (e.ctrlKey) mods.push('Control');
  } else {
    if (e.ctrlKey) mods.push('Ctrl');
    if (e.metaKey) mods.push('Super');
  }
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  return [...mods, key].join('+');
}

/** Human-readable label for an accelerator on the given platform. */
export function formatAccelerator(accelerator: string, platform: string): string {
  if (!accelerator) return '';
  const mac = platform === 'darwin';
  return accelerator
    .split('+')
    .map((part) => {
      const p = part.toLowerCase();
      if (p === 'commandorcontrol' || p === 'cmdorctrl') return mac ? '⌘' : 'Ctrl';
      if (p === 'command' || p === 'cmd') return '⌘';
      if (p === 'control' || p === 'ctrl') return mac ? '⌃' : 'Ctrl';
      if (p === 'alt' || p === 'option') return mac ? '⌥' : 'Alt';
      if (p === 'shift') return mac ? '⇧' : 'Shift';
      if (p === 'super' || p === 'meta') return mac ? '⌘' : 'Win';
      if (p === 'escape') return 'Esc';
      if (p === 'delete') return 'Del';
      return part.length === 1 ? part.toUpperCase() : part;
    })
    .join(mac ? '' : '+');
}
