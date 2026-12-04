import { app, Menu, nativeImage, Tray } from 'electron';
import trayPng from '../../resources/tray.png?asset';
import trayTemplatePng from '../../resources/trayTemplate.png?asset';
import trayTemplate2xPng from '../../resources/trayTemplate@2x.png?asset';

export interface TrayActions {
  isDrawing(): boolean;
  toggleDraw(): void;
  overlaysVisible(): boolean;
  toggleOverlays(): void;
  showToolbar(): void;
  clearAll(): void;
  openSettings(): void;
  quit(): void;
}

let tray: Tray | null = null;

function createIcon(): Electron.NativeImage {
  if (process.platform === 'darwin') {
    const image = nativeImage.createFromPath(trayTemplatePng);
    image.addRepresentation({
      scaleFactor: 2,
      buffer: nativeImage.createFromPath(trayTemplate2xPng).toPNG(),
    });
    image.setTemplateImage(true);
    return image;
  }
  return nativeImage.createFromPath(trayPng);
}

export function createTray(actions: TrayActions): Tray {
  tray = new Tray(createIcon());
  tray.setToolTip('Markly');
  const refresh = (): void => {
    tray?.setContextMenu(
      Menu.buildFromTemplate([
        {
          label: actions.isDrawing() ? 'Stop drawing' : 'Start drawing',
          accelerator: 'CommandOrControl+Shift+D',
          click: actions.toggleDraw,
        },
        {
          label: actions.overlaysVisible() ? 'Hide drawings' : 'Show drawings',
          click: actions.toggleOverlays,
        },
        { label: 'Show toolbar', click: actions.showToolbar },
        { label: 'Clear all', accelerator: 'CommandOrControl+Shift+X', click: actions.clearAll },
        { type: 'separator' },
        { label: 'Settings…', click: actions.openSettings },
        { label: `Markly ${app.getVersion()}`, enabled: false },
        { type: 'separator' },
        { label: 'Quit Markly', click: actions.quit },
      ]),
    );
  };
  refresh();
  // Rebuild labels right before showing, so they reflect the current state.
  tray.on('click', () => {
    refresh();
    if (process.platform === 'win32') actions.showToolbar();
  });
  tray.on('right-click', refresh);
  (tray as Tray & { refreshMenu?: () => void }).refreshMenu = refresh;
  return tray;
}

export function refreshTray(): void {
  (tray as (Tray & { refreshMenu?: () => void }) | null)?.refreshMenu?.();
}
