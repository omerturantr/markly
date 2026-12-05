import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IpcChannels, type MarklyApi } from '@markly/shared';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

// Only whitelisted, typed functions are exposed. No raw ipcRenderer access.
const api: MarklyApi = {
  platform: process.platform,
  getAppInfo: () => ipcRenderer.invoke(IpcChannels.appGetInfo),

  runAction: (action) => ipcRenderer.send(IpcChannels.actionRun, action),

  getMode: () => ipcRenderer.invoke(IpcChannels.modeGet),
  setMode: (mode) => ipcRenderer.invoke(IpcChannels.modeSet, mode),
  onModeChanged: (cb) => subscribe(IpcChannels.modeChanged, cb),

  getTool: () => ipcRenderer.invoke(IpcChannels.toolGet),
  setTool: (patch) => ipcRenderer.send(IpcChannels.toolSet, patch),
  onToolChanged: (cb) => subscribe(IpcChannels.toolChanged, cb),

  getBoard: () => ipcRenderer.invoke(IpcChannels.boardGet),
  onBoardChanged: (cb) => subscribe(IpcChannels.boardChanged, cb),

  getVisibility: () => ipcRenderer.invoke(IpcChannels.visibilityGet),
  onVisibilityChanged: (cb) => subscribe(IpcChannels.visibilityChanged, cb),

  onCanvasCommand: (cb) => subscribe(IpcChannels.canvasCommand, cb),
  didCanvasAction: () => ipcRenderer.send(IpcChannels.canvasDidAction),
  overlayInteracted: () => ipcRenderer.send(IpcChannels.overlayInteracted),

  getHistory: () => ipcRenderer.invoke(IpcChannels.historyGet),
  onHistoryChanged: (cb) => subscribe(IpcChannels.historyChanged, cb),

  getShortcuts: () => ipcRenderer.invoke(IpcChannels.shortcutsGet),
  setShortcuts: (map) => ipcRenderer.invoke(IpcChannels.shortcutsSet, map),
  resetShortcuts: () => ipcRenderer.invoke(IpcChannels.shortcutsReset),
  onShortcutsChanged: (cb) => subscribe(IpcChannels.shortcutsChanged, cb),
  suspendShortcuts: (suspended) => ipcRenderer.send(IpcChannels.shortcutsSuspend, suspended),

  openSettings: () => ipcRenderer.send(IpcChannels.settingsOpen),
  openLogFolder: () => ipcRenderer.send(IpcChannels.logOpenFolder),

  getToolbarState: () => ipcRenderer.invoke(IpcChannels.toolbarGetState),
  setToolbarOrientation: (orientation) =>
    ipcRenderer.send(IpcChannels.toolbarSetOrientation, orientation),
  hideToolbar: () => ipcRenderer.send(IpcChannels.toolbarHide),
  setToolbarCollapsed: (collapsed) => ipcRenderer.send(IpcChannels.toolbarSetCollapsed, collapsed),
  setToolbarAutoCollapse: (enabled) =>
    ipcRenderer.send(IpcChannels.toolbarSetAutoCollapse, enabled),
  onToolbarChanged: (cb) => subscribe(IpcChannels.toolbarChanged, cb),
  resizeToolbar: (width, height) => ipcRenderer.send(IpcChannels.toolbarResize, width, height),
};

contextBridge.exposeInMainWorld('markly', api);
