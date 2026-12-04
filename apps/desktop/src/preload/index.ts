import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IpcChannels, type MarklyApi } from '@markly/shared';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

// Only whitelisted, typed functions are exposed. No raw ipcRenderer access.
const api: MarklyApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannels.appGetInfo),

  getMode: () => ipcRenderer.invoke(IpcChannels.modeGet),
  setMode: (mode) => ipcRenderer.invoke(IpcChannels.modeSet, mode),
  toggleMode: () => ipcRenderer.invoke(IpcChannels.modeToggle),
  onModeChanged: (cb) => subscribe(IpcChannels.modeChanged, cb),

  getTool: () => ipcRenderer.invoke(IpcChannels.toolGet),
  setTool: (patch) => ipcRenderer.send(IpcChannels.toolSet, patch),
  onToolChanged: (cb) => subscribe(IpcChannels.toolChanged, cb),

  requestCanvas: (request) => ipcRenderer.send(IpcChannels.canvasRequest, request),
  onCanvasCommand: (cb) => subscribe(IpcChannels.canvasCommand, cb),
  didCanvasAction: () => ipcRenderer.send(IpcChannels.canvasDidAction),

  getHistory: () => ipcRenderer.invoke(IpcChannels.historyGet),
  onHistoryChanged: (cb) => subscribe(IpcChannels.historyChanged, cb),

  getOverlayDisplay: () => ipcRenderer.invoke(IpcChannels.overlayGetDisplay),

  getToolbarState: () => ipcRenderer.invoke(IpcChannels.toolbarGetState),
  setToolbarOrientation: (orientation) =>
    ipcRenderer.send(IpcChannels.toolbarSetOrientation, orientation),
  hideToolbar: () => ipcRenderer.send(IpcChannels.toolbarHide),
  resizeToolbar: (width, height) => ipcRenderer.send(IpcChannels.toolbarResize, width, height),
};

contextBridge.exposeInMainWorld('markly', api);
