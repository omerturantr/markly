import type { BrowserWindow } from 'electron';
import { shell, type BrowserWindowConstructorOptions } from 'electron';
import { join } from 'node:path';
import { is } from '@electron-toolkit/utils';
import { isSafeExternalUrl } from '../security';

export type Page = 'overlay' | 'toolbar' | 'index';

export const securePrefs: BrowserWindowConstructorOptions['webPreferences'] = {
  preload: join(import.meta.dirname, '../preload/index.cjs'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  webSecurity: true,
  spellcheck: false,
};

export function hardenAndLoad(win: BrowserWindow, page: Page): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/${page}.html`);
  } else {
    void win.loadFile(join(import.meta.dirname, `../renderer/${page}.html`));
  }
}
