import { app, BrowserWindow, Notification, screen } from 'electron';
import appIcon from '../../../resources/icon.png?asset';
import { IpcChannels, type ToolbarOrientation, type ToolbarState } from '@markly/shared';
import { hardenAndLoad, securePrefs } from './common';
import { store } from '../store';

let toolbar: BrowserWindow | null = null;
let saveTimer: NodeJS.Timeout | undefined;
let collapsed = false;

export function getToolbarState(): ToolbarState {
  const saved = store.get('toolbar');
  return { orientation: saved.orientation, collapsed, autoCollapse: saved.autoCollapse !== false };
}

function emitToolbarState(): void {
  getToolbar()?.webContents.send(IpcChannels.toolbarChanged, getToolbarState());
}

/** Shrink to (or expand from) the small round button. The renderer resizes the window. */
export function setToolbarCollapsed(value: boolean): void {
  if (value === collapsed) return;
  collapsed = value;
  emitToolbarState();
  getToolbar()?.moveTop();
}

export function setToolbarAutoCollapse(enabled: boolean): void {
  store.set('toolbar', { ...store.get('toolbar'), autoCollapse: enabled });
  emitToolbarState();
}

export function isToolbarCollapsed(): boolean {
  return collapsed;
}

export function getToolbar(): BrowserWindow | null {
  return toolbar && !toolbar.isDestroyed() ? toolbar : null;
}

/** Keep a saved position only if it is still visible on some display. */
function restorePosition(width: number, height: number): { x: number; y: number } {
  const saved = store.get('toolbar');
  if (saved.x !== null && saved.y !== null) {
    const area = screen.getDisplayMatching({ x: saved.x, y: saved.y, width, height }).workArea;
    const inside =
      saved.x + 40 > area.x &&
      saved.y + 20 > area.y &&
      saved.x < area.x + area.width - 40 &&
      saved.y < area.y + area.height - 20;
    if (inside) return { x: saved.x, y: saved.y };
  }
  const area = screen.getPrimaryDisplay().workArea;
  return { x: Math.round(area.x + (area.width - width) / 2), y: area.y + 24 };
}

export function createToolbar(): BrowserWindow {
  const width = 600;
  const height = 60;
  const { x, y } = restorePosition(width, height);
  toolbar = new BrowserWindow({
    x,
    y,
    width,
    height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    // The toolbar is Markly's taskbar / dock entry: clicking it there minimizes and restores.
    minimizable: true,
    fullscreenable: false,
    skipTaskbar: false,
    hasShadow: false,
    title: 'Markly',
    icon: appIcon,
    webPreferences: securePrefs,
  });
  // One level above the overlays so it is always clickable.
  toolbar.setAlwaysOnTop(true, 'screen-saver', 1);
  toolbar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  // Keep the toolbar out of screenshots and recordings (Windows/macOS).
  toolbar.setContentProtection(true);
  toolbar.on('moved', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const win = getToolbar();
      if (!win) return;
      const [nx, ny] = win.getPosition();
      store.set('toolbar', { ...store.get('toolbar'), x: nx ?? null, y: ny ?? null });
    }, 300);
  });
  toolbar.once('ready-to-show', () => {
    toolbar?.showInactive();
    toolbar?.moveTop();
  });
  // The taskbar shows the window title; keep it "Markly" instead of the page's <title>.
  toolbar.on('page-title-updated', (event) => event.preventDefault());
  // "Close window" from the taskbar means exit, like any other app.
  toolbar.on('close', () => app.quit());
  toolbar.on('closed', () => (toolbar = null));
  hardenAndLoad(toolbar, 'toolbar');
  return toolbar;
}

export function resizeToolbar(width: number, height: number): void {
  const win = getToolbar();
  if (!win) return;
  const w = Math.max(32, Math.min(1200, Math.ceil(width)));
  const h = Math.max(32, Math.min(1200, Math.ceil(height)));
  const [cw, ch] = win.getContentSize();
  if (cw === w && ch === h) return;
  win.setContentSize(w, h);
  // Expanding next to a screen edge must not push the toolbar off screen.
  const bounds = win.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const x = Math.min(Math.max(bounds.x, area.x), area.x + area.width - bounds.width);
  const y = Math.min(Math.max(bounds.y, area.y), area.y + area.height - bounds.height);
  if (x !== bounds.x || y !== bounds.y) win.setPosition(x, y);
}

export function setToolbarOrientation(orientation: ToolbarOrientation): void {
  store.set('toolbar', { ...store.get('toolbar'), orientation });
}

export function showToolbar(): void {
  const win = getToolbar() ?? createToolbar();
  if (win.isMinimized()) win.restore();
  win.showInactive();
  win.moveTop();
}

/** Visible on screen: shown and not minimized to the taskbar. */
export function toolbarOnScreen(): boolean {
  const win = getToolbar();
  return !!win && win.isVisible() && !win.isMinimized();
}

let hideHintShown = false;

export function hideToolbar(): void {
  getToolbar()?.hide();
  // Hiding is not quitting: say once where Markly went and how to exit.
  if (!hideHintShown && Notification.isSupported()) {
    hideHintShown = true;
    new Notification({
      title: 'Markly is still running',
      body: 'Your drawings stay on screen. Click the tray icon to bring the toolbar back, or use Exit (power button) to close Markly.',
    }).show();
  }
}
