import { BrowserWindow } from 'electron';
import { hardenAndLoad, securePrefs } from './common';

let settings: BrowserWindow | null = null;

export function openSettings(): void {
  if (settings && !settings.isDestroyed()) {
    settings.show();
    settings.focus();
    return;
  }
  settings = new BrowserWindow({
    width: 560,
    height: 520,
    show: false,
    title: 'Markly',
    autoHideMenuBar: true,
    webPreferences: securePrefs,
  });
  settings.once('ready-to-show', () => settings?.show());
  settings.on('closed', () => (settings = null));
  hardenAndLoad(settings, 'index');
}
