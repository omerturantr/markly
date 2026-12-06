<img src="apps/desktop/resources/icon.png" alt="Markly logo" width="96" align="right">

# Markly

Draw, highlight and point things out on top of any app — then click through while your drawings
stay on screen. For teachers, presenters, streamers and anyone who explains things on a screen.

**[⬇ Download for Windows, macOS and Linux](https://github.com/omerturantr/markly/releases/latest)**
· **[Get it from the Microsoft Store](https://apps.microsoft.com/detail/9PK2BB4FWW1H)**

![Markly annotating a lesson slide](docs/images/markly-lesson.png)

## Features

- **Tools:** pen (graphics tablet pressure), highlighter, line, arrow, rectangle, ellipse, text,
  numbered markers — hold Shift for straight lines, squares and circles
- **Click-through mode:** drawings stay visible while your clicks reach the app underneath
- **Eraser:** left-click removes a whole drawing, right-click only what it touches
- **Whiteboard / blackboard**, hide / show drawings, unlimited undo / redo
- **Shortcuts for everything**, editable in Settings
- **Compact toolbar** that shrinks to a single button while you draw
- Multiple monitors and high-DPI displays; no account, no tracking ([privacy](PRIVACY.md))

## Default shortcuts

| Action                 | Global shortcut             | Key while drawing |
| ---------------------- | --------------------------- | ----------------- |
| Pen                    | Shift+Z                     | P                 |
| Highlighter            | Ctrl+Shift+H                | H                 |
| Eraser                 | Shift+X                     | E                 |
| Line / Arrow           | Ctrl+Shift+L / Ctrl+Shift+A | L / A             |
| Rectangle / Ellipse    | Ctrl+Shift+R / Ctrl+Shift+C | R / O             |
| Text / Numbered marker | Ctrl+Shift+T / —            | T / N             |
| Cursor (click through) | Shift+A                     | Esc               |
| Undo / Redo            | Shift+S / —                 | Ctrl+Z / Ctrl+Y   |
| Clear all              | Shift+C                     | Delete            |
| Whiteboard             | Shift+F                     | W                 |
| Hide / show drawings   | Ctrl+Shift+M                | —                 |
| Hide to tray           | Ctrl+Shift+I                | —                 |
| Exit                   | Ctrl+Shift+X                | —                 |

Keys 1–8 pick a color while drawing. On macOS, Ctrl is ⌘.

## Install notes

Builds on GitHub are not code-signed yet: on Windows choose **More info → Run anyway**; on macOS
right-click the app and choose **Open**. The Microsoft Store version is signed by Microsoft.

## Development

Requirements: Node 22.12+ and pnpm 10 (`corepack enable`).

```bash
pnpm install
pnpm dev:desktop   # Electron app
pnpm verify        # format, lint, typecheck, unit tests
pnpm --filter @markly/desktop test:e2e   # Electron end-to-end tests (Linux: xvfb-run)
```

Docs: [architecture plan](docs/PLAN.md) · [decisions](docs/DECISIONS.md) ·
[releasing](docs/RELEASING.md) · [Microsoft Store](docs/MICROSOFT_STORE.md) ·
[changelog](CHANGELOG.md) · [contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE) © 2026 Ömer Turan
