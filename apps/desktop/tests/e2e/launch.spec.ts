import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test';

type Hooks = {
  setMode(mode: 'draw' | 'click-through'): void;
  runAction(action: string): void;
  getMode(): string;
  getTool(): string;
  getBoard(): string;
  overlayCount(): number;
  toolbarVisible(): boolean;
  toolbarCollapsed(): boolean;
  raiseCount(): number;
  setAutoCollapse(enabled: boolean): void;
  toolbarSize(): number[];
  toolbarInTaskbar(): boolean;
  closeToolbarWindow(): void;
};

let app: ElectronApplication;

test.beforeEach(async () => {
  app = await electron.launch({
    args: ['.'],
    cwd: process.cwd(),
    env: {
      ...process.env,
      MARKLY_E2E: '1',
      MARKLY_USER_DATA: mkdtempSync(join(tmpdir(), 'markly-e2e-')),
    },
  });
});

test.afterEach(async () => {
  // The exit test already closed the app.
  await app.close().catch(() => {});
});

const hook = <R>(fn: (h: Hooks) => R) =>
  app.evaluate((_electron, src) => {
    const h = (globalThis as unknown as { __markly: Hooks }).__markly;
    if (!h) return null; // app still starting
    return new Function('h', `return (${src})(h)`)(h);
  }, fn.toString()) as Promise<R>;

async function windowByTitle(title: string): Promise<Page> {
  await expect
    .poll(async () => (await Promise.all(app.windows().map((w) => w.title()))).includes(title))
    .toBe(true);
  for (const w of app.windows()) if ((await w.title()) === title) return w;
  throw new Error(`no window titled ${title}`);
}

type OverlayHook = {
  elementCount(): number;
  kinds(): string[];
  strokes(): { points: number; pressure: number[] }[];
  touchAction(): string;
  cursor(): string;
  alphaAt(x: number, y: number): number;
};
const overlayHook = <R>(overlay: Page, fn: (h: OverlayHook) => R) =>
  overlay.evaluate(
    (src) =>
      new Function('h', `return (${src})(h)`)(
        (globalThis as unknown as { __marklyOverlay: OverlayHook }).__marklyOverlay,
      ),
    fn.toString(),
  ) as Promise<R>;

async function drag(page: Page, from: [number, number], to: [number, number], steps = 10) {
  await page.mouse.move(...from);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++)
    await page.mouse.move(
      from[0] + ((to[0] - from[0]) * i) / steps,
      from[1] + ((to[1] - from[1]) * i) / steps,
    );
  await page.mouse.up();
}

test('launches with an overlay per display and a toolbar', async () => {
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await windowByTitle('Markly Toolbar');
  await expect.poll(() => hook((h) => h.toolbarVisible())).toBe(true);
  expect(await hook((h) => h.getMode())).toBe('click-through');
});

test('pen: draw, undo, redo, click-through keeps the drawing, clear', async () => {
  // These steps click the full toolbar while drawing.
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await hook((h) => h.setAutoCollapse(false));
  const overlay = await windowByTitle('Markly Overlay');
  const toolbar = await windowByTitle('Markly Toolbar');
  const count = () => overlayHook(overlay, (h) => h.elementCount());

  await toolbar.getByRole('radio', { name: 'Pen' }).click();
  await expect.poll(() => hook((h) => h.getMode())).toBe('draw');
  await expect(overlay.locator('body')).toHaveClass(/drawing/);

  await drag(overlay, [100, 100], [250, 180]);
  await expect.poll(count).toBe(1);

  await toolbar.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(count).toBe(0);
  await toolbar.getByRole('button', { name: 'Redo' }).click();
  await expect.poll(count).toBe(1);

  await toolbar.getByRole('radio', { name: 'Click-through mode' }).click();
  await expect.poll(() => hook((h) => h.getMode())).toBe('click-through');
  await expect(overlay.locator('body')).not.toHaveClass(/drawing/);
  expect(await count()).toBe(1);

  await toolbar.getByRole('button', { name: 'Clear all' }).click();
  await expect.poll(count).toBe(0);
});

test('every tool creates its element; eraser and keys work', async () => {
  const overlay = await windowByTitle('Markly Overlay');
  const toolbar = await windowByTitle('Markly Toolbar');
  const kinds = () => overlayHook(overlay, (h) => h.kinds());

  await toolbar.getByRole('radio', { name: 'Highlighter' }).click();
  await drag(overlay, [60, 60], [200, 60]);
  await expect.poll(kinds).toEqual(['stroke']);

  // Switch tools with keys while drawing.
  await overlay.keyboard.press('r');
  await expect.poll(() => hook((h) => h.getTool())).toBe('rectangle');
  await drag(overlay, [300, 100], [420, 200]);
  await overlay.keyboard.press('a');
  await drag(overlay, [80, 300], [220, 250]);
  await overlay.keyboard.press('l');
  await drag(overlay, [80, 380], [220, 380]);
  await overlay.keyboard.press('o');
  await drag(overlay, [450, 300], [560, 380]);
  await expect.poll(kinds).toEqual(['stroke', 'rectangle', 'arrow', 'line', 'ellipse']);

  await overlay.keyboard.press('n');
  await overlay.mouse.click(500, 60);
  await overlay.mouse.click(540, 60);
  await expect
    .poll(kinds)
    .toEqual(['stroke', 'rectangle', 'arrow', 'line', 'ellipse', 'marker', 'marker']);

  await overlay.keyboard.press('t');
  await overlay.mouse.click(300, 420);
  await overlay.keyboard.type('Hello');
  await overlay.keyboard.press('Enter');
  await expect.poll(async () => (await kinds()).includes('text')).toBe(true);

  // Eraser: drag across the rectangle's left edge removes only the rectangle.
  await overlay.keyboard.press('e');
  await drag(overlay, [290, 150], [310, 150], 4);
  await expect.poll(async () => (await kinds()).includes('rectangle')).toBe(false);
  expect((await kinds()).length).toBe(7);

  // Undo brings the rectangle back (erasing is undoable).
  await overlay.keyboard.press('Control+z');
  await expect.poll(async () => (await kinds()).includes('rectangle')).toBe(true);

  // Whiteboard cycles off → white → black → off.
  await overlay.keyboard.press('w');
  await expect.poll(() => hook((h) => h.getBoard())).toBe('white');
  await expect(overlay.locator('body')).toHaveClass(/board-white/);
  await overlay.keyboard.press('w');
  await overlay.keyboard.press('w');
  await expect.poll(() => hook((h) => h.getBoard())).toBe('off');

  // Esc returns to cursor mode.
  await overlay.keyboard.press('Escape');
  await expect.poll(() => hook((h) => h.getMode())).toBe('click-through');
});

test('a global tool shortcut starts drawing with that tool and toggles it off', async () => {
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await hook((h) => h.runAction('eraser'));
  await expect.poll(() => hook((h) => h.getMode())).toBe('draw');
  expect(await hook((h) => h.getTool())).toBe('eraser');
  await hook((h) => h.runAction('eraser'));
  await expect.poll(() => hook((h) => h.getMode())).toBe('click-through');
});

test('settings: shortcuts can be changed, conflicts and unsafe combos are flagged, reset works', async () => {
  const toolbar = await windowByTitle('Markly Toolbar');
  await toolbar.getByRole('button', { name: 'Settings' }).click();
  const settings = await windowByTitle('Markly Settings');

  const eraserGlobal = settings.getByRole('button', { name: 'Eraser: global shortcut' });
  await eraserGlobal.click();
  await expect(eraserGlobal).toContainText('Press keys');
  await settings.keyboard.press('Control+Shift+H'); // same as Highlighter
  await expect(settings.locator('tr[data-action="eraser"] .issue')).toContainText(
    'Same as Highlighter',
  );

  await eraserGlobal.click();
  await settings.keyboard.press('Z'); // a bare key is not allowed globally
  await expect(settings.locator('tr[data-action="eraser"] .issue')).toContainText(
    'needs a modifier',
  );

  await eraserGlobal.click();
  await settings.keyboard.press('Shift+Q'); // allowed, with a warning
  await expect(settings.locator('tr[data-action="eraser"] .issue')).toHaveCount(0);
  await expect(settings.locator('tr[data-action="eraser"] .warning')).toContainText('capital Q');

  await eraserGlobal.click();
  await settings.keyboard.press('Control+Alt+E');
  await expect(settings.locator('tr[data-action="eraser"] .issue')).toHaveCount(0);
  await expect(eraserGlobal).toHaveText('Ctrl+Alt+E');

  // Draw-mode key change is picked up by the overlay right away.
  const penKey = settings.getByRole('button', { name: 'Pen: key while drawing' });
  await penKey.click();
  await settings.keyboard.press('B');
  await expect(penKey).toHaveText('B');

  // The toolbar tooltip shows the new shortcut.
  await expect(toolbar.getByRole('radio', { name: 'Eraser' })).toHaveAttribute(
    'title',
    /Ctrl\+Alt\+E/,
  );

  await settings.getByRole('button', { name: 'Reset shortcuts' }).click();
  await expect(penKey).toHaveText('P');
  await expect(eraserGlobal).toHaveText('Shift+X');
  await expect(settings.getByRole('button', { name: 'Pen: global shortcut' })).toHaveText(
    'Shift+Z',
  );
});

test('Exit on the toolbar quits the app and removes the drawings', async () => {
  // These steps click the full toolbar while drawing.
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await hook((h) => h.setAutoCollapse(false));
  const overlay = await windowByTitle('Markly Overlay');
  const toolbar = await windowByTitle('Markly Toolbar');
  await toolbar.getByRole('radio', { name: 'Pen' }).click();
  await drag(overlay, [100, 100], [250, 180]);
  await expect.poll(() => overlayHook(overlay, (h) => h.elementCount())).toBe(1);

  const closed = app.waitForEvent('close');
  await toolbar.getByRole('button', { name: 'Exit Markly' }).click();
  await closed;
});

test('Hide to tray hides only the toolbar; the app keeps running', async () => {
  const toolbar = await windowByTitle('Markly Toolbar');
  await expect.poll(() => hook((h) => h.toolbarVisible())).toBe(true);
  await toolbar.getByRole('button', { name: 'Hide to tray' }).click();
  await expect.poll(() => hook((h) => h.toolbarVisible())).toBe(false);
  expect(await hook((h) => h.overlayCount())).toBeGreaterThan(0);
});

// Minimize itself can't be exercised here: Xvfb has no window manager to minimize into.
test('the toolbar is a normal taskbar window and closing it exits', async () => {
  await windowByTitle('Markly Toolbar');
  await expect.poll(() => hook((h) => h.toolbarVisible())).toBe(true);
  expect(await hook((h) => h.toolbarInTaskbar())).toBe(true);

  const closed = app.waitForEvent('close');
  await hook((h) => h.closeToolbarWindow()); // "Close window" in the taskbar
  await closed;
});

test('picking a color in cursor mode switches to the pen', async () => {
  // These steps click the full toolbar while drawing.
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await hook((h) => h.setAutoCollapse(false));
  const toolbar = await windowByTitle('Markly Toolbar');
  await hook((h) => h.runAction('arrow'));
  await hook((h) => h.setMode('click-through'));
  await expect.poll(() => hook((h) => h.getMode())).toBe('click-through');

  await toolbar.getByRole('radio', { name: 'Color 5' }).click();
  await expect.poll(() => hook((h) => h.getMode())).toBe('draw');
  expect(await hook((h) => h.getTool())).toBe('pen');
  await expect(toolbar.getByRole('radio', { name: 'Color 5' })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // While drawing, a color change keeps the current tool.
  await hook((h) => h.runAction('rectangle'));
  await toolbar.getByRole('radio', { name: 'Color 2' }).click();
  await expect(toolbar.getByRole('radio', { name: 'Color 2' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  expect(await hook((h) => h.getTool())).toBe('rectangle');
});

test('toolbar auto-collapses while drawing and expands in cursor mode', async () => {
  const toolbar = await windowByTitle('Markly Toolbar');
  const overlay = await windowByTitle('Markly Overlay');
  await expect.poll(() => hook((h) => h.toolbarSize()[0] ?? 0)).toBeGreaterThan(200);

  await toolbar.getByRole('radio', { name: 'Pen' }).click();
  await expect.poll(() => hook((h) => h.toolbarCollapsed())).toBe(true);
  await expect.poll(() => hook((h) => h.toolbarSize()[0] ?? 0)).toBeLessThan(80);

  // Open it mid-drawing (e.g. to change color); drawing again tucks it away.
  await toolbar.getByRole('button', { name: 'Expand toolbar' }).click();
  await expect.poll(() => hook((h) => h.toolbarCollapsed())).toBe(false);
  await drag(overlay, [400, 400], [500, 450]);
  await expect.poll(() => hook((h) => h.toolbarCollapsed())).toBe(true);

  await hook((h) => h.runAction('cursor'));
  await expect.poll(() => hook((h) => h.toolbarCollapsed())).toBe(false);
  await expect.poll(() => hook((h) => h.toolbarSize()[0] ?? 0)).toBeGreaterThan(200);

  // Manual collapse works in cursor mode too.
  await toolbar.getByRole('button', { name: 'Collapse toolbar' }).click();
  await expect.poll(() => hook((h) => h.toolbarCollapsed())).toBe(true);
});

test('auto-collapse can be turned off in Settings', async () => {
  const toolbar = await windowByTitle('Markly Toolbar');
  await toolbar.getByRole('button', { name: 'Settings' }).click();
  const settings = await windowByTitle('Markly Settings');
  const box = settings.getByRole('checkbox', { name: /Shrink the toolbar/ });
  await expect(box).toBeChecked();
  await box.uncheck();
  await hook((h) => h.runAction('pen'));
  await expect.poll(() => hook((h) => h.getMode())).toBe('draw');
  expect(await hook((h) => h.toolbarCollapsed())).toBe(false);
});

test('a graphics tablet pen draws a full stroke with pressure', async () => {
  const overlay = await windowByTitle('Markly Overlay');
  expect(await overlayHook(overlay, (h) => h.touchAction())).toBe('none');
  await hook((h) => h.runAction('pen'));
  await expect(overlay.locator('body')).toHaveClass(/drawing/);

  // Real pen input through the Chrome DevTools Protocol (pointerType "pen" with pressure).
  const cdp = await overlay.context().newCDPSession(overlay);
  const pen = (
    type: 'mousePressed' | 'mouseMoved' | 'mouseReleased',
    x: number,
    y: number,
    force: number,
  ) =>
    cdp.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
      pointerType: 'pen',
      force,
    });
  await pen('mousePressed', 100, 300, 0.3);
  for (let i = 1; i <= 20; i++)
    await pen('mouseMoved', 100 + i * 12, 300 + Math.sin(i / 3) * 30, 0.3 + i * 0.03);
  await pen('mouseReleased', 340, 300, 0);

  await expect.poll(() => overlayHook(overlay, (h) => h.strokes().length)).toBe(1);
  const [stroke] = await overlayHook(overlay, (h) => h.strokes());
  expect(stroke?.points).toBeGreaterThan(15);
  expect(Math.max(...(stroke?.pressure ?? []))).toBeGreaterThan(0.6);

  // A second stroke right after works too (the reported bug left only one dot).
  await pen('mousePressed', 100, 400, 0.5);
  for (let i = 1; i <= 10; i++) await pen('mouseMoved', 100 + i * 15, 400, 0.5);
  await pen('mouseReleased', 250, 400, 0);
  await expect.poll(() => overlayHook(overlay, (h) => h.strokes().length)).toBe(2);
});

test('pen cursor: + at the thinnest width, a sized dot otherwise', async () => {
  const overlay = await windowByTitle('Markly Overlay');
  const toolbar = await windowByTitle('Markly Toolbar');
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await hook((h) => h.setAutoCollapse(false));
  await toolbar.getByRole('radio', { name: 'Width 2', exact: true }).click(); // also switches to the pen
  await expect.poll(() => overlayHook(overlay, (h) => h.cursor())).toBe('crosshair');
  await toolbar.getByRole('radio', { name: 'Width 14' }).click();
  await expect.poll(() => overlayHook(overlay, (h) => h.cursor())).toContain('data:image/svg+xml');
  await toolbar.getByRole('radio', { name: 'Rectangle' }).click();
  await expect.poll(() => overlayHook(overlay, (h) => h.cursor())).toBe('crosshair');
});

test('eraser: left click removes the whole line, right click only the part it touches', async () => {
  const overlay = await windowByTitle('Markly Overlay');
  await hook((h) => h.runAction('pen'));
  await expect(overlay.locator('body')).toHaveClass(/drawing/);
  await overlay.keyboard.press('4'); // green, easy to see in screenshots
  await drag(overlay, [100, 300], [500, 300], 20);
  await drag(overlay, [100, 400], [500, 400], 20);
  const kinds = () => overlayHook(overlay, (h) => h.kinds());
  const alpha = (x: number, y: number) =>
    overlay.evaluate(
      ([px, py]) =>
        (
          globalThis as unknown as { __marklyOverlay: { alphaAt(x: number, y: number): number } }
        ).__marklyOverlay.alphaAt(px, py),
      [x, y] as const,
    );
  await expect.poll(kinds).toEqual(['stroke', 'stroke']);

  await overlay.keyboard.press('e');
  // Right-drag across the middle of the first line: a gap, both ends stay.
  await overlay.mouse.move(300, 270);
  await overlay.mouse.down({ button: 'right' });
  await overlay.mouse.move(300, 300, { steps: 5 });
  await overlay.mouse.move(300, 330, { steps: 5 });
  await overlay.mouse.up({ button: 'right' });
  await expect.poll(kinds).toEqual(['stroke', 'stroke', 'erase']);
  expect(await alpha(300, 300)).toBe(0);
  expect(await alpha(150, 300)).toBeGreaterThan(0);
  expect(await alpha(450, 300)).toBeGreaterThan(0);

  // Undo brings the gap back.
  await overlay.keyboard.press('Control+z');
  await expect.poll(() => alpha(300, 300)).toBeGreaterThan(0);
  await overlay.keyboard.press('Control+y');
  await expect.poll(() => alpha(300, 300)).toBe(0);

  // Left-drag touching the second line removes it entirely.
  await drag(overlay, [300, 390], [300, 410], 4);
  await expect.poll(kinds).toEqual(['stroke', 'erase']);
  expect(await alpha(150, 400)).toBe(0);
});

// Xvfb has no window manager, so real z-order can't be observed here; this checks the
// toolbar stays visible and usable through whiteboard + tool changes.
test('whiteboard + tool change keeps the small toolbar button available', async () => {
  const toolbar = await windowByTitle('Markly Toolbar');
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await hook((h) => h.runAction('whiteboard'));
  await expect.poll(() => hook((h) => h.getBoard())).toBe('white');
  // Hooks are serialized into the main process, so each action is spelled out.
  const check = async () => {
    await expect.poll(() => hook((h) => h.toolbarCollapsed())).toBe(true);
    expect(await hook((h) => h.toolbarVisible())).toBe(true);
  };
  await hook((h) => h.runAction('pen'));
  await check();
  await hook((h) => h.runAction('arrow'));
  await check();
  await hook((h) => h.runAction('highlighter'));
  await check();
  await toolbar.getByRole('button', { name: 'Expand toolbar' }).click();
  await expect.poll(() => hook((h) => h.toolbarCollapsed())).toBe(false);
});

test('every click on the drawing layer lifts the toolbar back on top', async () => {
  const overlay = await windowByTitle('Markly Overlay');
  await hook((h) => h.runAction('eraser'));
  await expect(overlay.locator('body')).toHaveClass(/drawing/);
  const before = await hook((h) => h.raiseCount());
  await drag(overlay, [200, 200], [260, 220], 4);
  await expect.poll(() => hook((h) => h.raiseCount())).toBeGreaterThanOrEqual(before + 2);
});

test('color swatches keep their color on hover', async () => {
  const toolbar = await windowByTitle('Markly Toolbar');
  const swatch = toolbar.getByRole('radio', { name: 'Color 4' });
  await swatch.hover();
  // The test tsconfig has no DOM types; describe the one call we need.
  type Css = { getComputedStyle(el: unknown): { backgroundColor: string } };
  await expect
    .poll(() =>
      swatch.evaluate((el) => (globalThis as unknown as Css).getComputedStyle(el).backgroundColor),
    )
    .toBe('rgb(52, 199, 89)');
});
