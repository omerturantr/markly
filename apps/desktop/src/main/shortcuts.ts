import { globalShortcut, Notification } from 'electron';
import log from 'electron-log/main';
import { findShortcutConflicts, type ShortcutAction, type ShortcutMap } from '@markly/shared';

export type ShortcutHandlers = Record<ShortcutAction, () => void>;

export interface ShortcutReport {
  failed: ShortcutAction[];
  conflicts: ShortcutAction[][];
}

/** Registers global shortcuts; reports ones taken by another app or duplicated internally. */
export function registerShortcuts(map: ShortcutMap, handlers: ShortcutHandlers): ShortcutReport {
  globalShortcut.unregisterAll();
  const conflicts = findShortcutConflicts(map);
  const failed: ShortcutAction[] = [];
  const skip = new Set(conflicts.flatMap((group) => group.slice(1)));

  for (const [action, accelerator] of Object.entries(map) as [ShortcutAction, string][]) {
    if (!accelerator || skip.has(action)) continue;
    let ok = false;
    try {
      ok = globalShortcut.register(accelerator, handlers[action]);
    } catch (error) {
      log.warn(`invalid accelerator ${accelerator}`, error);
    }
    if (!ok) failed.push(action);
  }

  if (failed.length || conflicts.length) {
    const lines = [
      ...failed.map((a) => `${map[a]} is already used by another app (${a}).`),
      ...conflicts.map((g) => `${g.join(' and ')} share the same shortcut.`),
    ];
    log.warn('shortcut problems:', lines);
    if (Notification.isSupported()) {
      new Notification({ title: 'Markly: shortcut conflict', body: lines.join('\n') }).show();
    }
  }
  return { failed, conflicts };
}
