import Store from 'electron-store';
import { DEFAULT_TOOL_STATE, type ToolbarOrientation, type ToolState } from '@markly/shared';

export interface PersistedState {
  tool: ToolState;
  /** Validated with mergeShortcuts() on read; older versions stored a different shape. */
  shortcuts: unknown;
  /** Which DEFAULT_SHORTCUTS generation the stored map is based on. */
  shortcutsVersion: number;
  toolbar: { x: number | null; y: number | null; orientation: ToolbarOrientation };
  firstRunDone: boolean;
}

export const store = new Store<PersistedState>({
  name: 'settings',
  defaults: {
    tool: DEFAULT_TOOL_STATE,
    shortcuts: {},
    shortcutsVersion: 0,
    toolbar: { x: null, y: null, orientation: 'horizontal' },
    firstRunDone: false,
  },
});
