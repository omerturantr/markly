import { app, BrowserWindow, Notification } from 'electron';
import { electronApp, optimizer } from '@electron-toolkit/utils';
import log from 'electron-log/main';
import { BOARD_CYCLE, IpcChannels, isToolId, type ActionId, type DrawMode } from '@markly/shared';
import { registerIpc } from './ipc';
import { initShortcuts } from './shortcuts';
import { state } from './state';
import { store } from './store';
import { createTray, refreshTray } from './tray';
import {
  applyModeToOverlays,
  destroyOverlays,
  getOverlays,
  hideOverlays,
  showOverlays,
  syncOverlays,
  watchDisplays,
} from './windows/overlay';
import { getSettingsWindow, openSettings } from './windows/settings';
import {
  createToolbar,
  getToolbar,
  getToolbarState,
  hideToolbar,
  isToolbarCollapsed,
  setToolbarAutoCollapse,
  setToolbarCollapsed,
  showToolbar,
  toolbarOnScreen,
} from './windows/toolbar';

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

/**
 * Keep the toolbar (and Settings) above the overlays. On Windows every always-on-top window
 * shares one band and the most recently activated one wins — `relativeLevel` only exists on
 * macOS — so focusing an overlay for draw mode can bury the toolbar. That is invisible over
 * a transparent overlay but hides it completely under the whiteboard. Re-raise right away and
 * once more after the asynchronous activation has settled.
 */
let raiseCount = 0;
let raiseTimers: NodeJS.Timeout[] = [];

function raiseFloatingWindows(): void {
  raiseCount += 1;
  const raise = () => {
    const toolbar = getToolbar();
    if (toolbar?.isVisible() && !toolbar.isMinimized()) toolbar.moveTop();
    getSettingsWindow()?.moveTop();
  };
  raise();
  // Collapse bursts (every stroke sends two requests) into one delayed follow-up.
  for (const t of raiseTimers) clearTimeout(t);
  raiseTimers = [setTimeout(raise, 60), setTimeout(raise, 250)];
}

function setMode(mode: DrawMode): void {
  if (mode === 'draw' && !state.visible) setVisible(true);
  const changed = mode !== state.mode;
  state.setMode(mode);
  applyModeToOverlays(mode);
  if (mode === 'draw') raiseFloatingWindows();
  // Auto-collapse: small button while drawing, full toolbar back in cursor mode.
  if (changed && getToolbarState().autoCollapse) setToolbarCollapsed(mode === 'draw');
  refreshTray();
}

function setVisible(visible: boolean): void {
  if (!visible && state.mode === 'draw') setMode('click-through');
  if (visible) showOverlays();
  else hideOverlays();
  state.setVisible(visible);
  refreshTray();
}

function canvasCommand(action: 'undo' | 'redo' | 'clearAll'): void {
  const overlays = getOverlays();
  if (action === 'clearAll') {
    for (const win of overlays.values()) win.webContents.send(IpcChannels.canvasCommand, 'clear');
    return;
  }
  const displayId = action === 'undo' ? state.takeUndo() : state.takeRedo();
  if (displayId === null) return;
  overlays.get(displayId)?.webContents.send(IpcChannels.canvasCommand, action);
}

/**
 * Single entry point for every shortcut, toolbar button and in-overlay key.
 * `global` presses of the active tool toggle drawing off, so one shortcut starts and stops.
 */
function runAction(action: ActionId, source: 'global' | 'ui' | 'key'): void {
  if (isToolId(action)) {
    if (source === 'global' && state.mode === 'draw' && state.tool.tool === action) {
      setMode('click-through');
      return;
    }
    state.setTool({ tool: action });
    setMode('draw');
    return;
  }
  switch (action) {
    case 'cursor':
      setMode('click-through');
      break;
    case 'undo':
    case 'redo':
    case 'clearAll':
      canvasCommand(action);
      break;
    case 'whiteboard':
      if (!state.visible) setVisible(true);
      state.setBoard(BOARD_CYCLE[state.board]);
      raiseFloatingWindows();
      break;
    case 'hideShow':
      setVisible(!state.visible);
      break;
    case 'toolbar':
      if (toolbarOnScreen()) hideToolbar();
      else showToolbar();
      break;
    case 'quit':
      quitApp();
      break;
  }
}

app.on('second-instance', () => showToolbar());

/**
 * Exit for real: drawings disappear at once (overlays are destroyed before anything else),
 * and if something blocks the normal quit sequence we force the exit.
 */
function quitApp(): void {
  if (quitting) return;
  quitting = true;
  destroyOverlays();
  setTimeout(() => app.exit(0), 2000).unref();
  app.quit();
}

app.on('before-quit', () => {
  // Also covers quitting from the OS (taskbar, Cmd+Q, shutdown).
  quitting = true;
  destroyOverlays();
});

void app.whenReady().then(() => {
  electronApp.setAppUserModelId('dev.omerturan.markly');
  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window));

  registerIpc({ setMode, runAction, raiseFloatingWindows });
  // If the user opened the small toolbar mid-drawing (e.g. to change color), tuck it away
  // again as soon as they draw the next thing.
  state.on('action', () => {
    if (state.mode === 'draw' && getToolbarState().autoCollapse && !isToolbarCollapsed())
      setToolbarCollapsed(true);
  });
  syncOverlays();
  watchDisplays(raiseFloatingWindows);
  // Whenever an overlay is activated (draw mode, a click on it, Alt+Tab), lift the toolbar.
  app.on('browser-window-focus', (_, win) => {
    if ([...getOverlays().values()].includes(win)) raiseFloatingWindows();
  });
  createToolbar();

  createTray({
    isDrawing: () => state.mode === 'draw',
    toggleDraw: () => setMode(state.mode === 'draw' ? 'click-through' : 'draw'),
    overlaysVisible: () => state.visible,
    toggleOverlays: () => setVisible(!state.visible),
    showToolbar,
    clearAll: () => canvasCommand('clearAll'),
    openSettings: () => {
      setMode('click-through');
      openSettings();
    },
    quit: quitApp,
  });

  initShortcuts((action) => runAction(action, 'global'));

  if (!store.get('firstRunDone')) {
    store.set('firstRunDone', true);
    if (Notification.isSupported()) {
      new Notification({
        title: 'Markly is running',
        body: `Press Shift+Z to draw, Shift+A to go back to the cursor. Change shortcuts in Settings (gear icon on the toolbar).`,
      }).show();
    }
  }

  app.on('activate', () => showToolbar());

  if (process.env.MARKLY_E2E === '1') {
    (globalThis as Record<string, unknown>).__markly = {
      setMode,
      runAction: (a: ActionId) => runAction(a, 'global'),
      getMode: () => state.mode,
      getTool: () => state.tool.tool,
      getBoard: () => state.board,
      overlayCount: () => getOverlays().size,
      toolbarVisible: toolbarOnScreen,
      toolbarCollapsed: isToolbarCollapsed,
      raiseCount: () => raiseCount,
      setAutoCollapse: setToolbarAutoCollapse,
      toolbarSize: () => getToolbar()?.getContentSize() ?? [0, 0],
      toolbarInTaskbar: () => !!getToolbar() && getToolbar()?.isMinimizable() === true,
      closeToolbarWindow: () => getToolbar()?.close(),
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
