/**
 * Single source of truth for IPC channel names and their payload/return types.
 * main registers handlers by these names; preload exposes typed wrappers.
 */
import type { ActionId, ShortcutConflict, ShortcutMap } from './shortcuts';
import type { BoardMode, DrawMode, ToolState } from './tools';

export const IpcChannels = {
  appGetInfo: 'app:get-info',
  actionRun: 'action:run',
  modeGet: 'mode:get',
  modeSet: 'mode:set',
  modeChanged: 'mode:changed',
  toolGet: 'tool:get',
  toolSet: 'tool:set',
  toolChanged: 'tool:changed',
  boardGet: 'board:get',
  boardChanged: 'board:changed',
  visibilityGet: 'visibility:get',
  visibilityChanged: 'visibility:changed',
  canvasCommand: 'canvas:command',
  canvasDidAction: 'canvas:did-action',
  overlayInteracted: 'overlay:interacted',
  historyGet: 'history:get',
  historyChanged: 'history:changed',
  shortcutsGet: 'shortcuts:get',
  shortcutsSet: 'shortcuts:set',
  shortcutsReset: 'shortcuts:reset',
  shortcutsChanged: 'shortcuts:changed',
  shortcutsSuspend: 'shortcuts:suspend',
  settingsOpen: 'settings:open',
  logOpenFolder: 'log:open-folder',
  toolbarGetState: 'toolbar:get-state',
  toolbarSetOrientation: 'toolbar:set-orientation',
  toolbarHide: 'toolbar:hide',
  toolbarResize: 'toolbar:resize',
  toolbarSetCollapsed: 'toolbar:set-collapsed',
  toolbarChanged: 'toolbar:changed',
  toolbarSetAutoCollapse: 'toolbar:set-auto-collapse',
} as const;

export type IpcChannel = (typeof IpcChannels)[keyof typeof IpcChannels];

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

/** Commands the main process sends to one overlay. */
export type CanvasCommand = 'undo' | 'redo' | 'clear';

export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
}

export type ToolbarOrientation = 'horizontal' | 'vertical';

export interface ToolbarState {
  orientation: ToolbarOrientation;
  /** Shrunk to a single small button. */
  collapsed: boolean;
  /** Shrink automatically while drawing, expand again in cursor mode. */
  autoCollapse: boolean;
}

export interface ShortcutsState {
  map: ShortcutMap;
  platform: string;
  conflicts: ShortcutConflict[];
  /** Global shortcuts the OS refused (usually taken by another app). */
  failed: ActionId[];
  /** Global shortcuts rejected by validation, with the reason. */
  invalid: Partial<Record<ActionId, string>>;
  /** Global shortcuts that work but have a side effect worth knowing. */
  warnings: Partial<Record<ActionId, string>>;
}

/** Shape of the API exposed on window.markly by the preload script. */
export interface MarklyApi {
  platform: string;
  getAppInfo(): Promise<AppInfo>;

  /** Run any shortcut-able action (select tool, undo, clear, ...). */
  runAction(action: ActionId): void;

  getMode(): Promise<DrawMode>;
  setMode(mode: DrawMode): Promise<void>;
  onModeChanged(cb: (mode: DrawMode) => void): () => void;

  getTool(): Promise<ToolState>;
  setTool(patch: Partial<ToolState>): void;
  onToolChanged(cb: (tool: ToolState) => void): () => void;

  getBoard(): Promise<BoardMode>;
  onBoardChanged(cb: (board: BoardMode) => void): () => void;

  getVisibility(): Promise<boolean>;
  onVisibilityChanged(cb: (visible: boolean) => void): () => void;

  onCanvasCommand(cb: (command: CanvasCommand) => void): () => void;
  /** Overlay reports that it committed an undoable action (stroke, shape, erase, clear). */
  didCanvasAction(): void;
  /** Overlay was clicked/tapped (Windows raises it above the toolbar when that happens). */
  overlayInteracted(): void;

  getHistory(): Promise<HistoryState>;
  onHistoryChanged(cb: (state: HistoryState) => void): () => void;

  getShortcuts(): Promise<ShortcutsState>;
  setShortcuts(map: ShortcutMap): Promise<ShortcutsState>;
  resetShortcuts(): Promise<ShortcutsState>;
  onShortcutsChanged(cb: (state: ShortcutsState) => void): () => void;
  /** Pause global shortcuts while the settings window records a new one. */
  suspendShortcuts(suspended: boolean): void;

  openSettings(): void;
  openLogFolder(): void;

  getToolbarState(): Promise<ToolbarState>;
  setToolbarOrientation(orientation: ToolbarOrientation): void;
  hideToolbar(): void;
  setToolbarCollapsed(collapsed: boolean): void;
  setToolbarAutoCollapse(enabled: boolean): void;
  onToolbarChanged(cb: (state: ToolbarState) => void): () => void;
  /** Toolbar reports its rendered content size so the window can fit it. */
  resizeToolbar(width: number, height: number): void;
}

export function isKnownChannel(value: string): value is IpcChannel {
  return (Object.values(IpcChannels) as string[]).includes(value);
}
