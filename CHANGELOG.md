# Changelog

All notable changes to Markly are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/). Detailed, bilingual (TR/EN) notes for each release
live in [`docs/releases/`](docs/releases/).

## [Unreleased]

## [0.2.2] - 2026-12-06

### Changed

- New Markly logo: a glossy, hand-drawn "M" in a coral-to-violet ink on a deep purple tile. It
  replaces the old icon everywhere: app and taskbar icon, tray / menu-bar icon, installer,
  Microsoft Store tiles, Store box art and poster art.
- Every icon is now generated from one source (`apps/desktop/branding/`), so a future logo change
  is a single command.

## [0.2.1] - 2026-12-06

### Added

- The Microsoft Store package now carries Markly's Partner Center identity ("Markly – Screen
  Marker") and is attached to the GitHub release, ready to upload.

## [0.2.0] - 2026-12-05

First release prepared for the Microsoft Store; versions are numeric from now on (the Store needs
increasing `major.minor.patch` numbers).

### Added

- Microsoft Store (MSIX/AppX) package built for every release, with Store tile and logo images.
  It is attached to the GitHub release once the Partner Center identity is set in
  `apps/desktop/store/identity.json`.
- Privacy policy (`PRIVACY.md`), Store listing text in English and Turkish
  (`docs/store/listing.md`) and a step-by-step publishing guide (`docs/MICROSOFT_STORE.md`).
- Store screenshots generated from the real app (`pnpm --filter @markly/desktop store:screenshots`).

## [0.1.0-alpha.14] - 2026-12-05

### Fixed

- Color swatches turned black on hover: the generic toolbar button hover style replaced the
  swatch color. Swatches now keep their color and grow slightly on hover.

## [0.1.0-alpha.13] - 2026-12-05

### Fixed

- Windows: after drawing or erasing, hovering the small toolbar button still showed the drawing
  cursor and a click drew instead of opening the toolbar. Every click on the drawing layer
  re-activates it and Windows stacks it above the toolbar again; the toolbar is now raised after
  each press and release on the drawing layer, not only when the layer gains focus.

## [0.1.0-alpha.12] - 2026-12-05

### Fixed

- Windows: with the whiteboard on, the small toolbar button sometimes disappeared after picking a
  tool. Entering draw mode focuses the overlay, and on Windows the most recently activated
  always-on-top window ends up on top, burying the toolbar under the opaque board. The toolbar
  (and Settings) are now raised again whenever an overlay is activated, the board turns on or
  the toolbar collapses.

## [0.1.0-alpha.11] - 2026-12-05

### Added

- Partial erase: with the eraser selected, **right-click** and drag removes only what the eraser
  passes over (lines, shapes, text, markers); **left-click** still removes whole drawings. Undoable.

## [0.1.0-alpha.10] - 2026-12-05

### Fixed

- Windows: videos in Chrome/Edge froze or went dark while drawing. In draw mode the overlay stopped
  being click-through and the browser's occlusion check treated it as an opaque full-screen
  window covering the video. The overlay is now a layered window at 254/255 opacity, which that
  check ignores.

## [0.1.0-alpha.9] - 2026-12-05

### Changed

- Pen cursor: a dot in the current color, as large as the line the pen draws, so you can see the
  width before drawing. At the thinnest width it stays a precise + crosshair. The highlighter
  shows a translucent dot of its width; shape tools keep the crosshair.

## [0.1.0-alpha.8] - 2026-12-05

### Fixed

- Drawing with a graphics tablet pen (or a touch screen) left a single dot: Windows treated the
  drag as a scroll gesture and cancelled the stroke. The overlay now opts out of touch gestures
  (`touch-action: none`) and suppresses pen press-and-hold menus.

### Added

- The eraser end of a stylus erases, whatever tool is selected.

## [0.1.0-alpha.7] - 2026-12-05

### Added

- The toolbar shrinks to a small round button while drawing and opens again in cursor mode.
  The button shows the current tool, its ring the current color; click it to open the toolbar,
  drag the ring to move it. Drawing again after opening it mid-drawing tucks it away.
- A collapse button on the toolbar to shrink it by hand at any time.
- Settings → Toolbar: turn automatic shrinking off.

## [0.1.0-alpha.6] - 2026-12-05

### Changed

- Picking a color or stroke width on the toolbar while in cursor mode switches straight to the
  pen and starts drawing. While drawing, it only changes the current tool's style.

## [0.1.0-alpha.5] - 2026-12-05

### Added

- Markly now has a taskbar / dock entry like any other app. Clicking it minimizes and restores
  the toolbar; "Close window" from the taskbar exits Markly.

### Fixed

- The tray icon (and the window icon) were missing in installed builds because the image files
  were not packaged.

## [0.1.0-alpha.4] - 2026-12-05

### Fixed

- Closing Markly left the drawings on screen: the toolbar's × only hid the toolbar while the
  drawing layer kept running. The toolbar now has a separate **Exit** (power) button that quits
  and removes every drawing immediately, and a **Hide to tray** button.
- Quitting always removes the drawings first and forces the exit if the normal shutdown stalls
  (also when quitting from the tray, the taskbar or the OS).

### Added

- A one-time notice when the toolbar is hidden, explaining that Markly is still running.

## [0.1.0-alpha.3] - 2026-12-05

### Added

- **Exit** action with its own shortcut (Ctrl/Cmd+Shift+X).
- Inline warning in Settings for `Shift+letter` global shortcuts (that capital letter can't be
  typed in other apps while Markly runs).

### Changed

- Default shortcuts now follow Screen Marker & Recorder's layout: Shift+Z pen,
  Ctrl+Shift+H/L/A/R/C/T highlighter/line/arrow/rectangle/ellipse/text, Shift+A cursor,
  Shift+S undo, Shift+X eraser, Shift+C clear all, Shift+F whiteboard, Ctrl+Shift+M hide/show,
  Ctrl+Shift+I hide to tray.
- Installs on the previous defaults move to the new ones automatically.
- `Shift+letter` is now accepted as a global shortcut; only a bare key is rejected.

## [0.1.0-alpha.2] - 2026-12-05

### Added

- Tools: highlighter, eraser, line, arrow, rectangle, ellipse, text and numbered markers.
  Holding Shift draws straight lines, squares and circles. Every action can be undone.
- Whiteboard / blackboard mode and hide/show drawings.
- Settings window: every action has a global shortcut and a key that works while drawing;
  conflicts and shortcuts taken by other apps are flagged; reset to defaults; open log folder.
- Toolbar: tool picker with cursor mode, board, visibility and settings buttons; tooltips show
  the current shortcuts.

## [0.1.0-alpha.1] - 2026-12-04

### Added

- Transparent always-on-top overlay on every monitor.
- Pen with smoothing and pen-pressure support, 8 colors, 5 stroke widths.
- Unlimited undo/redo and clear all.
- Click-through mode: clicks reach the app underneath while drawings stay on screen.
- Draggable toolbar (horizontal/vertical, remembers its position), tray icon, global shortcuts.
- Windows, macOS and Linux installers published to GitHub Releases.

[Unreleased]: https://github.com/omerturantr/markly/compare/v0.2.1...HEAD
[0.2.1]: https://github.com/omerturantr/markly/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.14...v0.2.0
[0.1.0-alpha.14]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.13...v0.1.0-alpha.14
[0.1.0-alpha.13]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.12...v0.1.0-alpha.13
[0.1.0-alpha.12]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.11...v0.1.0-alpha.12
[0.1.0-alpha.11]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.10...v0.1.0-alpha.11
[0.1.0-alpha.10]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.9...v0.1.0-alpha.10
[0.1.0-alpha.9]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.8...v0.1.0-alpha.9
[0.1.0-alpha.8]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.7...v0.1.0-alpha.8
[0.1.0-alpha.7]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.6...v0.1.0-alpha.7
[0.1.0-alpha.6]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.5...v0.1.0-alpha.6
[0.1.0-alpha.5]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.4...v0.1.0-alpha.5
[0.1.0-alpha.4]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.3...v0.1.0-alpha.4
[0.1.0-alpha.3]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.2...v0.1.0-alpha.3
[0.1.0-alpha.2]: https://github.com/omerturantr/markly/compare/v0.1.0-alpha.1...v0.1.0-alpha.2
[0.1.0-alpha.1]: https://github.com/omerturantr/markly/releases/tag/v0.1.0-alpha.1
