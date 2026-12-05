import { app, ipcMain, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import log from 'electron-log/main';
import { dirname } from 'node:path';
import {
  ACTION_IDS,
  DEFAULT_SHORTCUTS,
  IpcChannels,
  type ActionId,
  type AppInfo,
  type DrawMode,
  type ShortcutMap,
  type ShortcutsState,
  type ToolbarOrientation,
  type ToolbarState,
  type ToolState,
} from '@markly/shared';
import { applyShortcuts, getShortcutsState, suspendShortcuts } from './shortcuts';
import { state } from './state';
import { displayIdForWebContents, getOverlays } from './windows/overlay';
import { getSettingsWindow, openSettings } from './windows/settings';
import {
  getToolbar,
  getToolbarState,
  hideToolbar,
  resizeToolbar,
  setToolbarAutoCollapse,
  setToolbarCollapsed,
  setToolbarOrientation,
} from './windows/toolbar';

export interface IpcActions {
  setMode(mode: DrawMode): void;
  raiseFloatingWindows(): void;
  runAction(action: ActionId, source: 'ui' | 'key'): void;
}

/** Only accept IPC from our own pages (file:// in production, the dev server in dev). */
function trusted(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url ?? '';
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  return url.startsWith('file://') || (!!devUrl && url.startsWith(devUrl));
}

const isMode = (v: unknown): v is DrawMode => v === 'draw' || v === 'click-through';
const isAction = (v: unknown): v is ActionId =>
  typeof v === 'string' && (ACTION_IDS as string[]).includes(v);
const isOrientation = (v: unknown): v is ToolbarOrientation =>
  v === 'horizontal' || v === 'vertical';

/** Sends to every overlay, the toolbar and the settings window. */
export function broadcast(channel: string, payload: unknown): void {
  for (const win of getOverlays().values()) win.webContents.send(channel, payload);
  getToolbar()?.webContents.send(channel, payload);
  getSettingsWindow()?.webContents.send(channel, payload);
}

export function registerIpc(actions: IpcActions): void {
  const handle = <T>(channel: string, fn: (event: IpcMainInvokeEvent, ...args: unknown[]) => T) =>
    ipcMain.handle(channel, (event, ...args) => {
      if (!trusted(event)) throw new Error('untrusted sender');
      return fn(event, ...args);
    });
  const on = (channel: string, fn: (event: IpcMainEvent, ...args: unknown[]) => void) =>
    ipcMain.on(channel, (event, ...args) => {
      if (trusted(event)) fn(event, ...args);
    });

  handle(IpcChannels.appGetInfo, (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
  }));

  on(IpcChannels.actionRun, (event, action) => {
    if (!isAction(action)) return;
    // Keys pressed inside an overlay are "key"; toolbar/settings clicks are "ui".
    const fromOverlay = displayIdForWebContents(event.sender.id) !== null;
    actions.runAction(action, fromOverlay ? 'key' : 'ui');
  });

  handle(IpcChannels.modeGet, () => state.mode);
  handle(IpcChannels.modeSet, (_e, mode) => {
    if (isMode(mode)) actions.setMode(mode);
  });

  handle(IpcChannels.toolGet, (): ToolState => state.tool);
  on(IpcChannels.toolSet, (_e, patch) => {
    if (patch && typeof patch === 'object') state.setTool(patch as Partial<ToolState>);
  });

  handle(IpcChannels.boardGet, () => state.board);
  handle(IpcChannels.visibilityGet, () => state.visible);

  on(IpcChannels.canvasDidAction, (event) => {
    const displayId = displayIdForWebContents(event.sender.id);
    if (displayId !== null) state.recordAction(displayId);
  });
  handle(IpcChannels.historyGet, () => state.history);
  on(IpcChannels.overlayInteracted, (event) => {
    if (displayIdForWebContents(event.sender.id) !== null) actions.raiseFloatingWindows();
  });

  handle(IpcChannels.shortcutsGet, (): ShortcutsState => getShortcutsState());
  handle(IpcChannels.shortcutsSet, (_e, map): ShortcutsState => {
    if (!map || typeof map !== 'object') return getShortcutsState();
    const next = applyShortcuts(map as ShortcutMap, { notify: false });
    broadcast(IpcChannels.shortcutsChanged, next);
    return next;
  });
  handle(IpcChannels.shortcutsReset, (): ShortcutsState => {
    const next = applyShortcuts(structuredClone(DEFAULT_SHORTCUTS), { notify: false });
    broadcast(IpcChannels.shortcutsChanged, next);
    return next;
  });
  on(IpcChannels.shortcutsSuspend, (event, value) => {
    if (event.sender.id === getSettingsWindow()?.webContents.id) suspendShortcuts(value === true);
  });

  on(IpcChannels.settingsOpen, () => {
    actions.setMode('click-through');
    openSettings();
  });
  on(IpcChannels.logOpenFolder, () => {
    const file = log.transports.file.getFile().path;
    void shell.openPath(dirname(file));
  });

  handle(IpcChannels.toolbarGetState, (): ToolbarState => getToolbarState());
  on(IpcChannels.toolbarSetCollapsed, (_e, value) => {
    if (typeof value === 'boolean') setToolbarCollapsed(value);
  });
  on(IpcChannels.toolbarSetAutoCollapse, (_e, value) => {
    if (typeof value !== 'boolean') return;
    setToolbarAutoCollapse(value);
    getSettingsWindow()?.webContents.send(IpcChannels.toolbarChanged, getToolbarState());
  });
  on(IpcChannels.toolbarSetOrientation, (_e, orientation) => {
    if (isOrientation(orientation)) setToolbarOrientation(orientation);
  });
  on(IpcChannels.toolbarResize, (event, width, height) => {
    if (event.sender.id !== getToolbar()?.webContents.id) return;
    if (typeof width === 'number' && typeof height === 'number') resizeToolbar(width, height);
  });
  on(IpcChannels.toolbarHide, () => hideToolbar());

  // Keep every window in sync with the shared state.
  state.on('tool', (tool) => broadcast(IpcChannels.toolChanged, tool));
  state.on('board', (board) => broadcast(IpcChannels.boardChanged, board));
  state.on('visible', (visible) => broadcast(IpcChannels.visibilityChanged, visible));
  state.on('history', (history) =>
    getToolbar()?.webContents.send(IpcChannels.historyChanged, history),
  );
  state.on('mode', (mode) => getToolbar()?.webContents.send(IpcChannels.modeChanged, mode));
}
