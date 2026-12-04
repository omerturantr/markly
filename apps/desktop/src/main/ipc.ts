import { app, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import {
  IpcChannels,
  type AppInfo,
  type CanvasRequest,
  type DrawMode,
  type OverlayDisplayInfo,
  type ToolbarOrientation,
  type ToolbarState,
  type ToolState,
} from '@markly/shared';
import { state } from './state';
import { store } from './store';
import { displayIdForWebContents, getOverlays } from './windows/overlay';
import { getToolbar, hideToolbar, resizeToolbar, setToolbarOrientation } from './windows/toolbar';
import { screen } from 'electron';

export interface IpcActions {
  setMode(mode: DrawMode): void;
  toggleMode(): void;
  canvasRequest(request: CanvasRequest): void;
}

/** Only accept IPC from our own pages (file:// in production, the dev server in dev). */
function trusted(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url ?? '';
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  return url.startsWith('file://') || (!!devUrl && url.startsWith(devUrl));
}

const isMode = (v: unknown): v is DrawMode => v === 'draw' || v === 'click-through';
const isRequest = (v: unknown): v is CanvasRequest =>
  v === 'undo' || v === 'redo' || v === 'clear-all';
const isOrientation = (v: unknown): v is ToolbarOrientation =>
  v === 'horizontal' || v === 'vertical';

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

  handle(IpcChannels.modeGet, () => state.mode);
  handle(IpcChannels.modeSet, (_e, mode) => {
    if (isMode(mode)) actions.setMode(mode);
  });
  handle(IpcChannels.modeToggle, () => actions.toggleMode());

  handle(IpcChannels.toolGet, (): ToolState => state.tool);
  on(IpcChannels.toolSet, (_e, patch) => {
    if (patch && typeof patch === 'object') state.setTool(patch as Partial<ToolState>);
  });

  on(IpcChannels.canvasRequest, (_e, request) => {
    if (isRequest(request)) actions.canvasRequest(request);
  });
  on(IpcChannels.canvasDidAction, (event) => {
    const displayId = displayIdForWebContents(event.sender.id);
    if (displayId !== null) state.recordAction(displayId);
  });

  handle(IpcChannels.historyGet, () => state.history);

  handle(IpcChannels.overlayGetDisplay, (event): OverlayDisplayInfo => {
    const displayId = displayIdForWebContents(event.sender.id) ?? -1;
    const display = screen.getAllDisplays().find((d) => d.id === displayId);
    return { displayId, scaleFactor: display?.scaleFactor ?? 1 };
  });

  handle(IpcChannels.toolbarGetState, (): ToolbarState => ({
    orientation: store.get('toolbar').orientation,
  }));
  on(IpcChannels.toolbarSetOrientation, (_e, orientation) => {
    if (isOrientation(orientation)) setToolbarOrientation(orientation);
  });
  on(IpcChannels.toolbarResize, (event, width, height) => {
    if (event.sender.id !== getToolbar()?.webContents.id) return;
    if (typeof width === 'number' && typeof height === 'number') resizeToolbar(width, height);
  });
  on(IpcChannels.toolbarHide, () => hideToolbar());

  // Broadcast state changes to every window that cares.
  const broadcast = (channel: string, payload: unknown) => {
    for (const win of getOverlays().values()) win.webContents.send(channel, payload);
    getToolbar()?.webContents.send(channel, payload);
  };
  state.on('tool', (tool) => broadcast(IpcChannels.toolChanged, tool));
  state.on('history', (history) =>
    getToolbar()?.webContents.send(IpcChannels.historyChanged, history),
  );
  state.on('mode', (mode) => getToolbar()?.webContents.send(IpcChannels.modeChanged, mode));
}
