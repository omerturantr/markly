import { BrowserWindow, screen, type Display } from 'electron';
import log from 'electron-log/main';
import { IpcChannels, type DrawMode } from '@markly/shared';
import { hardenAndLoad, securePrefs } from './common';
import { state } from '../state';

const overlays = new Map<number, BrowserWindow>();

export function getOverlays(): ReadonlyMap<number, BrowserWindow> {
  return overlays;
}

export function displayIdForWebContents(id: number): number | null {
  for (const [displayId, win] of overlays) if (win.webContents.id === id) return displayId;
  return null;
}

function createOverlay(display: Display): BrowserWindow {
  const { x, y, width, height } = display.bounds;
  const win = new BrowserWindow({
    x,
    y,
    width,
    height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    enableLargerThanScreen: true,
    title: 'Markly Overlay',
    webPreferences: securePrefs,
  });
  // Above normal windows and the taskbar/dock, but the toolbar sits one level higher.
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setBounds(display.bounds); // re-apply: some WMs clamp the initial size
  if (process.platform === 'win32') {
    // Chrome/Edge stop rendering (and pause videos in) any window they think is fully
    // covered. In draw mode the overlay stops being click-through, and Windows then reports
    // it as an opaque full-screen window. A layered window with alpha < 255 is ignored by
    // that occlusion check, and 254/255 is visually identical to fully opaque.
    win.setOpacity(254 / 255);
  }
  applyModeToWindow(win, state.mode);
  win.once('ready-to-show', () => win.showInactive());
  win.on('closed', () => {
    if (overlays.get(display.id) === win) overlays.delete(display.id);
  });
  hardenAndLoad(win, 'overlay');
  log.info(
    `overlay created for display ${display.id} (${width}x${height} @${display.scaleFactor}x)`,
  );
  return win;
}

function applyModeToWindow(win: BrowserWindow, mode: DrawMode): void {
  if (mode === 'draw') {
    win.setIgnoreMouseEvents(false);
  } else {
    // The key feature: clicks go to the app underneath, drawings stay visible.
    win.setIgnoreMouseEvents(true, { forward: true });
  }
}

export function applyModeToOverlays(mode: DrawMode): void {
  for (const win of overlays.values()) {
    applyModeToWindow(win, mode);
    win.webContents.send(IpcChannels.modeChanged, mode);
  }
  if (mode === 'draw') {
    // Focus the overlay under the cursor so Esc / Ctrl+Z / 1–8 reach it.
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const target = overlays.get(display.id);
    if (target) {
      if (!target.isVisible()) showOverlays();
      target.focus();
    }
  } else {
    for (const win of overlays.values()) win.blur();
  }
}

export function syncOverlays(): void {
  const displays = screen.getAllDisplays();
  const ids = new Set(displays.map((d) => d.id));
  for (const [id, win] of overlays) {
    if (!ids.has(id)) {
      win.destroy();
      overlays.delete(id);
      state.forgetDisplay(id);
      log.info(`overlay removed for display ${id}`);
    }
  }
  for (const display of displays) {
    const existing = overlays.get(display.id);
    if (existing) existing.setBounds(display.bounds);
    else overlays.set(display.id, createOverlay(display));
  }
}

export function watchDisplays(onChange: () => void): void {
  screen.on('display-added', () => {
    syncOverlays();
    onChange();
  });
  screen.on('display-removed', () => {
    syncOverlays();
    onChange();
  });
  screen.on('display-metrics-changed', () => syncOverlays());
}

export function overlaysVisible(): boolean {
  return [...overlays.values()].some((w) => w.isVisible());
}

export function showOverlays(): void {
  for (const win of overlays.values()) win.showInactive();
}

export function hideOverlays(): void {
  for (const win of overlays.values()) win.hide();
}

export function destroyOverlays(): void {
  for (const win of overlays.values()) win.destroy();
  overlays.clear();
}
