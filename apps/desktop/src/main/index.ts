import { app, BrowserWindow, Notification } from 'electron';
import { electronApp, optimizer } from '@electron-toolkit/utils';
import log from 'electron-log/main';
import { IpcChannels, type CanvasRequest, type DrawMode } from '@markly/shared';
import { registerIpc } from './ipc';
import { registerShortcuts } from './shortcuts';
import { state } from './state';
import { store } from './store';
import { createTray, refreshTray } from './tray';
import {
  applyModeToOverlays,
  destroyOverlays,
  getOverlays,
  hideOverlays,
  overlaysVisible,
  showOverlays,
  syncOverlays,
  watchDisplays,
} from './windows/overlay';
import { openSettings } from './windows/settings';
import { createToolbar, getToolbar, showToolbar } from './windows/toolbar';

log.initialize();
log.errorHandler.startCatching();
log.info(`Markly ${app.getVersion()} starting on ${process.platform} ${process.arch}`);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

// Transparent windows on Linux need this for real alpha.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-transparent-visuals');

let quitting = false;

function setMode(mode: DrawMode): void {
  state.setMode(mode);
  applyModeToOverlays(mode);
  if (mode === 'draw') getToolbar()?.moveTop();
  refreshTray();
}

function toggleMode(): void {
  setMode(state.mode === 'draw' ? 'click-through' : 'draw');
}

function canvasRequest(request: CanvasRequest): void {
  const overlays = getOverlays();
  if (request === 'clear-all') {
    for (const win of overlays.values()) win.webContents.send(IpcChannels.canvasCommand, 'clear');
    return;
  }
  const displayId = request === 'undo' ? state.takeUndo() : state.takeRedo();
  if (displayId === null) return;
  overlays.get(displayId)?.webContents.send(IpcChannels.canvasCommand, request);
}

function toggleOverlays(): void {
  if (overlaysVisible()) {
    setMode('click-through');
    hideOverlays();
  } else {
    showOverlays();
  }
  refreshTray();
}

app.on('second-instance', () => showToolbar());

app.on('before-quit', () => {
  quitting = true;
});

void app.whenReady().then(() => {
  electronApp.setAppUserModelId('dev.omerturan.markly');
  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window));

  registerIpc({ setMode, toggleMode, canvasRequest });
  syncOverlays();
  watchDisplays(() => getToolbar()?.moveTop());
  createToolbar();

  createTray({
    isDrawing: () => state.mode === 'draw',
    toggleDraw: toggleMode,
    overlaysVisible,
    toggleOverlays,
    showToolbar,
    clearAll: () => canvasRequest('clear-all'),
    openSettings,
    quit: () => app.quit(),
  });

  registerShortcuts(store.get('shortcuts'), {
    toggleDraw: toggleMode,
    toggleClickThrough: () => setMode(state.mode === 'click-through' ? 'draw' : 'click-through'),
    clearAll: () => canvasRequest('clear-all'),
  });

  if (!store.get('firstRunDone')) {
    store.set('firstRunDone', true);
    const mod = process.platform === 'darwin' ? 'Cmd' : 'Ctrl';
    if (Notification.isSupported()) {
      new Notification({
        title: 'Markly is running',
        body: `Press ${mod}+Shift+D to draw, Esc to stop. Markly lives in the ${process.platform === 'darwin' ? 'menu bar' : 'system tray'}.`,
      }).show();
    }
  }

  app.on('activate', () => showToolbar());

  if (process.env.MARKLY_E2E === '1') {
    (globalThis as Record<string, unknown>).__markly = {
      setMode,
      getMode: () => state.mode,
      overlayCount: () => getOverlays().size,
      toolbarVisible: () => !!getToolbar()?.isVisible(),
    };
  }
});

// Overlays and the toolbar are always open; the app only quits from the tray or the OS.
app.on('window-all-closed', () => {
  if (quitting) app.quit();
});

app.on('will-quit', () => {
  destroyOverlays();
  for (const win of BrowserWindow.getAllWindows()) win.destroy();
});
