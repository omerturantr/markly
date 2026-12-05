import { globalShortcut, Notification } from 'electron';
import log from 'electron-log/main';
import {
  ACTION_IDS,
  ACTION_LABELS,
  findShortcutConflicts,
  DEFAULT_SHORTCUTS,
  SHORTCUTS_VERSION,
  formatAccelerator,
  globalAcceleratorWarning,
  mergeShortcuts,
  validateGlobalAccelerator,
  type ActionId,
  type ShortcutMap,
  type ShortcutsState,
} from '@markly/shared';
import { store } from './store';

type Runner = (action: ActionId) => void;

let current: ShortcutsState | null = null;
let runner: Runner = () => {};
let suspended = false;

export function initShortcuts(run: Runner): ShortcutsState {
  runner = run;
  // Pre-release builds had other defaults; move those installs to the current layout.
  if (store.get('shortcutsVersion') < SHORTCUTS_VERSION) {
    store.set('shortcuts', structuredClone(DEFAULT_SHORTCUTS));
    store.set('shortcutsVersion', SHORTCUTS_VERSION);
  }
  return applyShortcuts(mergeShortcuts(store.get('shortcuts')), { notify: true });
}

export function getShortcutsState(): ShortcutsState {
  return current ?? applyShortcuts(mergeShortcuts(store.get('shortcuts')), { notify: false });
}

/**
 * Validates, persists and registers a shortcut map. Global shortcuts that are invalid,
 * duplicated or refused by the OS are reported back instead of failing silently.
 */
export function applyShortcuts(map: ShortcutMap, opts: { notify: boolean }): ShortcutsState {
  const clean = mergeShortcuts(map);
  store.set('shortcuts', clean);
  const platform = process.platform;
  const conflicts = findShortcutConflicts(clean, platform);
  const invalid: Partial<Record<ActionId, string>> = {};
  const warnings: Partial<Record<ActionId, string>> = {};
  for (const action of ACTION_IDS) {
    const reason = validateGlobalAccelerator(clean[action].global);
    if (reason) invalid[action] = reason;
    const warning = globalAcceleratorWarning(clean[action].global);
    if (warning) warnings[action] = warning;
  }
  current = { map: clean, platform, conflicts, invalid, warnings, failed: [] };
  if (!suspended) current.failed = registerAll();

  if (opts.notify && (current.failed.length || current.conflicts.length)) {
    const lines = [
      ...current.failed.map(
        (a) =>
          `${formatAccelerator(clean[a].global, platform)} (${ACTION_LABELS[a]}) is used by another app.`,
      ),
      ...current.conflicts.map(
        (c) => `${c.actions.map((a) => ACTION_LABELS[a]).join(' and ')} share a shortcut.`,
      ),
    ];
    log.warn('shortcut problems:', lines);
    if (Notification.isSupported()) {
      new Notification({
        title: 'Markly: shortcut conflict',
        body: `${lines.join('\n')}\nChange it in Settings.`,
      }).show();
    }
  }
  return current;
}

function registerAll(): ActionId[] {
  globalShortcut.unregisterAll();
  if (!current) return [];
  const { map, conflicts, invalid } = current;
  // For duplicated globals only the first action gets the shortcut.
  const skip = new Set(
    conflicts.filter((c) => c.kind === 'global').flatMap((c) => c.actions.slice(1)),
  );
  const failed: ActionId[] = [];
  for (const action of ACTION_IDS) {
    const accelerator = map[action].global;
    if (!accelerator || skip.has(action) || invalid[action]) continue;
    let ok = false;
    try {
      ok = globalShortcut.register(accelerator, () => runner(action));
    } catch (error) {
      log.warn(`invalid accelerator ${accelerator}`, error);
    }
    if (!ok) failed.push(action);
  }
  return failed;
}

/** While the settings window records a new shortcut, existing ones must not fire. */
export function suspendShortcuts(value: boolean): void {
  if (value === suspended) return;
  suspended = value;
  if (suspended) globalShortcut.unregisterAll();
  else if (current) current.failed = registerAll();
}
