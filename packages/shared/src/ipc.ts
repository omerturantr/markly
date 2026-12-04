/**
 * Single source of truth for IPC channel names and their payload/return types.
 * main registers handlers by these names; preload exposes typed wrappers.
 */
import type { DrawMode, ToolState } from './tools';

export const IpcChannels = {
  appGetInfo: 'app:get-info',
  modeSet: 'mode:set',
  modeToggle: 'mode:toggle',
  modeChanged: 'mode:changed',
  modeGet: 'mode:get',
  toolGet: 'tool:get',
  toolSet: 'tool:set',
  toolChanged: 'tool:changed',
  canvasRequest: 'canvas:request',
  canvasCommand: 'canvas:command',
  canvasDidAction: 'canvas:did-action',
  historyGet: 'history:get',
  historyChanged: 'history:changed',
  overlayGetDisplay: 'overlay:get-display',
  toolbarGetState: 'toolbar:get-state',
  toolbarSetOrientation: 'toolbar:set-orientation',
  toolbarHide: 'toolbar:hide',
  toolbarResize: 'toolbar:resize',
} as const;

export type IpcChannel = (typeof IpcChannels)[keyof typeof IpcChannels];

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

/** Commands the main process sends to one overlay. */
export type CanvasCommand = 'undo' | 'redo' | 'clear';
/** What a renderer may ask the coordinator (main) to do. */
export type CanvasRequest = 'undo' | 'redo' | 'clear-all';

export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
}

export interface OverlayDisplayInfo {
  displayId: number;
  scaleFactor: number;
}

export type ToolbarOrientation = 'horizontal' | 'vertical';

export interface ToolbarState {
  orientation: ToolbarOrientation;
}

/** Shape of the API exposed on window.markly by the preload script. */
export interface MarklyApi {
  getAppInfo(): Promise<AppInfo>;

  getMode(): Promise<DrawMode>;
  setMode(mode: DrawMode): Promise<void>;
  toggleMode(): Promise<void>;
  onModeChanged(cb: (mode: DrawMode) => void): () => void;

  getTool(): Promise<ToolState>;
  setTool(patch: Partial<ToolState>): void;
  onToolChanged(cb: (tool: ToolState) => void): () => void;

  requestCanvas(request: CanvasRequest): void;
  onCanvasCommand(cb: (command: CanvasCommand) => void): () => void;
  /** Overlay reports that it committed an undoable action (stroke, clear). */
  didCanvasAction(): void;

  getHistory(): Promise<HistoryState>;
  onHistoryChanged(cb: (state: HistoryState) => void): () => void;

  getOverlayDisplay(): Promise<OverlayDisplayInfo>;

  getToolbarState(): Promise<ToolbarState>;
  setToolbarOrientation(orientation: ToolbarOrientation): void;
  hideToolbar(): void;
  /** Toolbar reports its rendered content size so the window can fit it. */
  resizeToolbar(width: number, height: number): void;
}

export function isKnownChannel(value: string): value is IpcChannel {
  return (Object.values(IpcChannels) as string[]).includes(value);
}
