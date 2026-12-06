# Markly brand assets

`build.py` is the single source of the Markly logo (the glossy "M"). `generate.sh` turns it into
every raster the app and the Store use:

| Output                                               | Used for                                |
| ---------------------------------------------------- | --------------------------------------- |
| `resources/icon.png`                                 | App, window, taskbar and installer icon |
| `resources/tray.png`                                 | Windows / Linux tray icon               |
| `resources/trayTemplate*.png`                        | macOS menu-bar template icon            |
| `resources/appx/*`                                   | Microsoft Store package tiles           |
| `store/logos/box-art-1x1.png`, `poster-art-9x16.png` | Store listing artwork                   |

```sh
cd apps/desktop/branding && ./generate.sh   # needs python3, ImageMagick, xvfb-run
```

Rendering goes through Electron (Chromium) rather than librsvg because the logo's soft highlights
use large Gaussian blurs, which librsvg draws with visible banding.
