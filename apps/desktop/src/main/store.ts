import { app } from 'electron';
import Store from 'electron-store';
import { DEFAULT_TOOL_STATE, type ToolbarOrientation, type ToolState } from '@markly/shared';

export interface PersistedState {
  tool: ToolState;
  /** Validated with mergeShortcuts() on read; older versions stored a different shape. */
  shortcuts: unknown;
  /** Which DEFAULT_SHORTCUTS generation the stored map is based on. */
  shortcutsVersion: number;
  toolbar: {
    x: number | null;
    y: number | null;
    orientation: ToolbarOrientation;
    /** Missing in settings from older versions; treated as true. */
    autoCollapse?: boolean;
  };
  firstRunDone: boolean;
}

// Tests run each launch against a fresh profile.
if (process.env.MARKLY_E2E === '1' && process.env.MARKLY_USER_DATA) {
  app.setPath('userData', process.env.MARKLY_USER_DATA);
}

export const store = new Store<PersistedState>({
  name: 'settings',
  defaults: {
    tool: DEFAULT_TOOL_STATE,
    shortcuts: {},
    shortcutsVersion: 0,
    toolbar: { x: null, y: null, orientation: 'horizontal', autoCollapse: true },
    firstRunDone: false,
  },
});
