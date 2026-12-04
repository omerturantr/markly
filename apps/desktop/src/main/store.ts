import Store from 'electron-store';
import {
  DEFAULT_SHORTCUTS,
  DEFAULT_TOOL_STATE,
  type ShortcutMap,
  type ToolbarOrientation,
  type ToolState,
} from '@markly/shared';

export interface PersistedState {
  tool: ToolState;
  shortcuts: ShortcutMap;
  toolbar: { x: number | null; y: number | null; orientation: ToolbarOrientation };
  firstRunDone: boolean;
}

export const store = new Store<PersistedState>({
  name: 'settings',
  defaults: {
    tool: DEFAULT_TOOL_STATE,
    shortcuts: DEFAULT_SHORTCUTS,
    toolbar: { x: null, y: null, orientation: 'horizontal' },
    firstRunDone: false,
  },
});
