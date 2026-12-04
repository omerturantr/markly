# Markly — Plan (Phase 0)

Status: draft for approval · Date: 2026-12-04 · Repo: `omerturantr/markly` (public)

Package versions below were checked against the npm registry on 2026-12-04. Dependencies are pinned with `^` on these minor versions, and `pnpm-lock.yaml` is committed.

---

## 1. Folder structure

```
markly/
├─ apps/
│  ├─ desktop/
│  │  ├─ electron.vite.config.ts
│  │  ├─ electron-builder.yml
│  │  ├─ resources/                 # app icons (icns/ico/png), tray icons
│  │  ├─ src/
│  │  │  ├─ main/
│  │  │  │  ├─ index.ts             # app lifecycle, single-instance lock
│  │  │  │  ├─ windows/
│  │  │  │  │  ├─ overlay.ts         # one per display, rebuilt on screen events
│  │  │  │  │  ├─ toolbar.ts         # setContentProtection(true)
│  │  │  │  │  ├─ settings.ts
│  │  │  │  │  ├─ webcam.ts          # Phase 4
│  │  │  │  │  └─ region-picker.ts   # Phase 3
│  │  │  │  ├─ ipc/                  # one handler file per domain, all channels from @markly/shared
│  │  │  │  ├─ shortcuts.ts          # globalShortcut + conflict detection
│  │  │  │  ├─ tray.ts
│  │  │  │  ├─ capture/              # screenshots, recording, ffmpeg (Phases 3–4)
│  │  │  │  ├─ store.ts              # electron-store + zod schema
│  │  │  │  ├─ updater.ts            # electron-updater (Phase 6)
│  │  │  │  └─ log.ts                # electron-log
│  │  │  ├─ preload/
│  │  │  │  └─ index.ts             # contextBridge.exposeInMainWorld('markly', typedApi)
│  │  │  └─ renderer/
│  │  │     ├─ overlay.html  toolbar.html  settings.html
│  │  │     └─ src/
│  │  │        ├─ overlay/          # canvas, drawing engine
│  │  │        ├─ toolbar/
│  │  │        ├─ settings/
│  │  │        ├─ drawing/          # pure TS vector model + commands (unit-tested)
│  │  │        └─ i18n/             # tr.json, en.json
│  │  └─ tests/
│  │     ├─ unit/                   # Vitest
│  │     └─ e2e/                    # Playwright _electron
│  └─ web/
│     ├─ app/[locale]/...           # Next.js App Router, TR/EN
│     ├─ lib/releases.ts            # GitHub API, revalidate: 3600
│     └─ next.config.ts
├─ packages/
│  └─ shared/
│     └─ src/
│        ├─ ipc.ts                  # channel names + payload/return types
│        ├─ settings.ts             # zod settings schema + defaults
│        ├─ shortcuts.ts            # default accelerators, tool keys
│        └─ index.ts
├─ .github/workflows/ci.yml         # Phase 0
├─ .github/workflows/release.yml    # Phase 6
├─ docs/  PLAN.md  DECISIONS.md  ARCHITECTURE.md  RELEASING.md
├─ .env.example
├─ .nvmrc                           # 22
├─ eslint.config.mjs  .prettierrc  tsconfig.base.json
├─ pnpm-workspace.yaml  turbo.json  package.json
```

## 2. Packages

**Root / tooling**

| Package                   | Version                                 | Purpose                                                                                                                                    |
| ------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| node                      | 22 LTS (≥ 22.12)                        | Required by Electron 45, electron-vite, Vitest 5                                                                                           |
| pnpm                      | 12.26 (via `packageManager` + corepack) | Workspaces                                                                                                                                 |
| turbo                     | 2.11                                    | Task pipeline + caching                                                                                                                    |
| typescript                | **6.0.3**                               | Strict mode. TS 7.0 is out, but typescript-eslint 8.74 and eslint-config-next still require `<6.1`, so we stay on 6.0 (see DECISIONS D-03) |
| eslint                    | 10.16                                   | Flat config                                                                                                                                |
| typescript-eslint         | 8.74                                    |                                                                                                                                            |
| eslint-plugin-react-hooks | 7.1                                     |                                                                                                                                            |
| prettier                  | 3.10                                    |                                                                                                                                            |
| vitest                    | 5.1                                     | Unit tests                                                                                                                                 |
| @playwright/test          | 1.65                                    | Electron smoke tests (`_electron.launch`)                                                                                                  |

**apps/desktop**

| Package                 | Version     | Purpose                                            |
| ----------------------- | ----------- | -------------------------------------------------- |
| electron                | 45.6        | Runtime                                            |
| electron-vite           | 6.0         | Build/dev for main, preload and renderer           |
| vite                    | 8.4         |                                                    |
| @vitejs/plugin-react    | 6.3         |                                                    |
| react / react-dom       | 19.3        |                                                    |
| electron-builder        | 26.18       | Packaging (NSIS, DMG, AppImage)                    |
| electron-updater        | 6.8         | Auto-update, GitHub provider (Phase 6)             |
| electron-store          | 12.0        | Settings (ESM-only → main process is built as ESM) |
| electron-log            | 5.4         | Logging                                            |
| zod                     | 4.6         | Settings schema + IPC payload validation           |
| perfect-freehand        | 1.2         | Pen strokes (Phase 1)                              |
| i18next / react-i18next | 27.2 / 18.0 | TR/EN (Phase 5)                                    |
| ffmpeg-static           | 5.3         | WebM → MP4 (Phase 4)                               |
| @electron-toolkit/utils | 4.0         | `is.dev`, `optimizer` helpers                      |

**apps/web**

| Package                            | Version | Purpose       |
| ---------------------------------- | ------- | ------------- |
| next                               | 16.5    | App Router    |
| react / react-dom                  | 19.3    |               |
| tailwindcss + @tailwindcss/postcss | 4.3     |               |
| next-intl                          | 4.16    | TR/EN routing |
| eslint-config-next                 | 16.5    |               |

**packages/shared**: zod only. Built as plain TS consumed through workspace `exports`. No separate build step; both apps compile it.

## 3. Window architecture

| Window            | Count                    | Key options                                                                                                                                                                                                                                | Notes                                                                                                                                                                                                                                                                                                                          |
| ----------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Overlay**       | 1 per display            | `frame:false, transparent:true, skipTaskbar:true, focusable` toggled, `hasShadow:false, resizable:false`, bounds = `display.bounds`, `setAlwaysOnTop(true, 'screen-saver')`, `setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:true})` | Starts in click-through: `setIgnoreMouseEvents(true, {forward:true})`. Draw mode → `setIgnoreMouseEvents(false)` + focus. **No** content protection, so drawings appear in captures. Rebuilt on `screen` `display-added` / `display-removed` / `display-metrics-changed`. Each window knows its `displayId` and `scaleFactor`. |
| **Toolbar**       | 1                        | Frameless, `alwaysOnTop` ('screen-saver' level, +1 relative level so it sits above the overlay), `setContentProtection(true)`, draggable region                                                                                            | Position + orientation persisted in the store. On Linux, content protection is a no-op; recordings/screenshots hide it by temporarily hiding the window during capture (fallback, see D-06).                                                                                                                                   |
| **Settings**      | 0–1                      | Normal framed window, created lazily                                                                                                                                                                                                       |                                                                                                                                                                                                                                                                                                                                |
| **Webcam bubble** | 0–1                      | Round, transparent, alwaysOnTop, draggable                                                                                                                                                                                                 | Phase 4                                                                                                                                                                                                                                                                                                                        |
| **Region picker** | 1 per display, transient | Full-screen, transparent, crosshair                                                                                                                                                                                                        | Phase 3/4                                                                                                                                                                                                                                                                                                                      |
| **Tray**          | —                        | Show/hide overlay, start/stop recording, settings, quit                                                                                                                                                                                    | macOS template icon                                                                                                                                                                                                                                                                                                            |

**Drawing state ownership:** each overlay renderer owns its own vector document (strokes are in that display's DIP coordinates, rendered × `devicePixelRatio`). The toolbar never touches canvases. It sends tool/colour/width changes to main, and main broadcasts them to all overlays. Undo/redo/clear target the overlay of the display under the cursor (clear-all targets every overlay).

**Security baseline (every window):** `contextIsolation:true, nodeIntegration:false, sandbox:true, webSecurity:true`; strict CSP meta tag (`default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob: mediastream:; style-src 'self' 'unsafe-inline'`); navigation and `window.open` are blocked; there is no remote content. The preload script exposes a single typed `window.markly` object. Each IPC handler validates the sender frame and its payload (zod).

## 4. IPC channels (defined in `packages/shared/src/ipc.ts`)

Naming: `domain:action`. `invoke` = renderer→main request/response; `send` = renderer→main fire-and-forget; `event` = main→renderer push.

| Channel                                        | Dir            | Payload → Result                                                                | Phase |
| ---------------------------------------------- | -------------- | ------------------------------------------------------------------------------- | ----- |
| `app:get-info`                                 | invoke         | → `{version, platform}`                                                         | 0     |
| `mode:set`                                     | invoke         | `{mode:'draw'\|'click-through'}` → `void`                                       | 1     |
| `mode:changed`                                 | event          | `{mode}` → overlays, toolbar                                                    | 1     |
| `tool:set`                                     | send           | `{tool, color?, width?}`                                                        | 1     |
| `tool:changed`                                 | event          | `{tool, color, width}`                                                          | 1     |
| `canvas:command`                               | event          | `{type:'undo'\|'redo'\|'clear'}` → overlay                                      | 1     |
| `canvas:history-state`                         | send           | `{canUndo, canRedo}` overlay → main → toolbar                                   | 1     |
| `overlay:set-whiteboard`                       | event          | `{mode:'off'\|'white'\|'black'}`                                                | 2     |
| `toolbar:set-orientation`                      | send           | `{orientation}`                                                                 | 2     |
| `toolbar:moved`                                | send           | `{x,y}` (debounced, persisted)                                                  | 2     |
| `settings:get`                                 | invoke         | → `Settings`                                                                    | 1     |
| `settings:set`                                 | invoke         | `Partial<Settings>` → `Settings` (validated)                                    | 1     |
| `settings:changed`                             | event          | `Settings`                                                                      | 1     |
| `shortcuts:check`                              | invoke         | `{accelerator}` → `{conflict: null\|'internal'\|'os'}`                          | 1     |
| `screenshot:take`                              | invoke         | `{scope:'all'\|'display'\|'region', displayId?, rect?, copy, save}` → `{path?}` | 3     |
| `region:select`                                | invoke         | `{purpose}` → `Rect\|null`                                                      | 3     |
| `recorder:list-sources`                        | invoke         | → `Source[]`                                                                    | 4     |
| `recorder:start` / `pause` / `resume` / `stop` | invoke         |                                                                                 | 4     |
| `recorder:state`                               | event          | `{state, elapsedMs}`                                                            | 4     |
| `recorder:save-chunk`                          | send           | `ArrayBuffer` (streamed to disk)                                                | 4     |
| `recorder:convert-mp4`                         | invoke         | `{path}` → `{path}`                                                             | 4     |
| `shell:show-in-folder` / `shell:open-path`     | invoke         | `{path}` (must be inside an allowed output dir)                                 | 3     |
| `log:open-folder`                              | invoke         |                                                                                 | 5     |
| `updater:check` / `updater:status`             | invoke / event |                                                                                 | 6     |

## 5. Phase 0 tasks

1. Create public repo `omerturantr/markly`; `main` + branch `chore/phase-0-scaffold`.
2. Root: `pnpm-workspace.yaml`, `turbo.json` (`dev`, `build`, `lint`, `typecheck`, `test`), `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`), ESLint flat config, Prettier, `.editorconfig`, `.nvmrc`, `.gitignore`, `.env.example` (`GITHUB_TOKEN=` for the web app).
3. `packages/shared`: `ipc.ts` with `app:get-info` only + the typed channel map pattern, plus one Vitest test.
4. `apps/desktop`: electron-vite scaffold, a single empty window that renders "Markly" and calls `app:get-info` through the preload (this proves the secure IPC path end-to-end), CSP, electron-log wired up, one Vitest test plus one Playwright smoke test (app launches, window title).
5. `apps/web`: Next.js 16 + Tailwind 4 empty landing page with `[locale]` routing stub.
6. Root scripts: `dev:desktop`, `dev:web`, `lint`, `typecheck`, `test`, `build`.
7. `.github/workflows/ci.yml`: ubuntu, Node 22, pnpm cache, `lint → typecheck → test → web build`; Playwright Electron smoke under `xvfb-run`.
8. `docs/DECISIONS.md`, stub `docs/ARCHITECTURE.md`.
9. Verify locally, commit (`chore: scaffold monorepo`), push branch, open PR.

**Acceptance:** `pnpm dev:desktop` opens an empty window; `pnpm dev:web` serves the site; CI is green on the PR.

## 6. Risks to watch early

- **Click-through + always-on-top behaviour differs per OS.** On macOS, the overlay needs `setVisibleOnAllWorkspaces` and `type:'panel'`-like behaviour to float above full-screen apps. On Linux/Wayland, transparent + click-through support depends on the compositor (X11 is reliable). Phase 1 will be tested on all three OSes as early as possible.
- **System audio on macOS:** Electron's `setDisplayMediaRequestHandler` supports `audio:'loopback'` on macOS 13+ via ScreenCaptureKit in recent Electron. Phase 4 will verify this against the docs. If it isn't reliable, the app will say so clearly.
- **Private repo + auto-update:** see D-05. Decision needed before Phase 6.
