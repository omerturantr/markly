import { EventEmitter } from 'node:events';
import {
  applyToolPatch,
  type BoardMode,
  type DrawMode,
  type HistoryState,
  type ToolState,
} from '@markly/shared';
import { store } from './store';

/**
 * App-wide state shared by every window. The overlays own their vector documents;
 * main only keeps the *order* of undoable actions across displays so that undo/redo
 * target the right overlay.
 */
class AppState extends EventEmitter<{
  mode: [DrawMode];
  tool: [ToolState];
  board: [BoardMode];
  visible: [boolean];
  history: [HistoryState];
  /** A new undoable action was committed on some overlay. */
  action: [];
}> {
  mode: DrawMode = 'click-through';
  tool: ToolState = applyToolPatch(store.get('tool'), {});
  board: BoardMode = 'off';
  visible = true;
  private undoStack: number[] = [];
  private redoStack: number[] = [];

  setMode(mode: DrawMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.emit('mode', mode);
  }

  setTool(patch: Partial<ToolState>): void {
    this.tool = applyToolPatch(this.tool, patch);
    store.set('tool', this.tool);
    this.emit('tool', this.tool);
  }

  setBoard(board: BoardMode): void {
    if (board === this.board) return;
    this.board = board;
    this.emit('board', board);
  }

  setVisible(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    this.emit('visible', visible);
  }

  recordAction(displayId: number): void {
    this.undoStack.push(displayId);
    this.redoStack = [];
    this.emitHistory();
    this.emit('action');
  }

  /** Returns the display whose overlay should undo, or null. */
  takeUndo(): number | null {
    const id = this.undoStack.pop();
    if (id === undefined) return null;
    this.redoStack.push(id);
    this.emitHistory();
    return id;
  }

  takeRedo(): number | null {
    const id = this.redoStack.pop();
    if (id === undefined) return null;
    this.undoStack.push(id);
    this.emitHistory();
    return id;
  }

  forgetDisplay(displayId: number): void {
    this.undoStack = this.undoStack.filter((id) => id !== displayId);
    this.redoStack = this.redoStack.filter((id) => id !== displayId);
    this.emitHistory();
  }

  get history(): HistoryState {
    return { canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 };
  }

  private emitHistory(): void {
    this.emit('history', this.history);
  }
}

export const state = new AppState();
