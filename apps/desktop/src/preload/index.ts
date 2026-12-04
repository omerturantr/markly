import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannels, type MarklyApi } from '@markly/shared';

// Only whitelisted, typed functions are exposed. No raw ipcRenderer access.
const api: MarklyApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannels.appGetInfo),
};

contextBridge.exposeInMainWorld('markly', api);
