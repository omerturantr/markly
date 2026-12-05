import { BrowserWindow } from 'electron';
import { hardenAndLoad, securePrefs } from './common';
import { suspendShortcuts } from '../shortcuts';

let settings: BrowserWindow | null = null;

export function openSettings(): void {
  if (settings && !settings.isDestroyed()) {
    settings.show();
    settings.focus();
    return;
  }
  settings = new BrowserWindow({
    width: 720,
    height: 760,
    minWidth: 560,
    minHeight: 480,
    show: false,
    title: 'Markly Settings',
    autoHideMenuBar: true,
    backgroundColor: '#18181b',
    webPreferences: securePrefs,
  });
  // The overlays float at screen-saver level; keep Settings above them so it is usable.
  settings.setAlwaysOnTop(true, 'screen-saver', 1);
  settings.once('ready-to-show', () => settings?.show());
  settings.on('closed', () => {
    settings = null;
    suspendShortcuts(false);
  });
  hardenAndLoad(settings, 'index');
}

export function getSettingsWindow(): BrowserWindow | null {
  return settings && !settings.isDestroyed() ? settings : null;
}
