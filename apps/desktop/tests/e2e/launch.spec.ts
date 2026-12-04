import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';

type Hooks = {
  setMode(mode: 'draw' | 'click-through'): void;
  getMode(): string;
  overlayCount(): number;
  toolbarVisible(): boolean;
};

let app: ElectronApplication;

test.beforeEach(async () => {
  app = await electron.launch({
    args: ['.'],
    cwd: process.cwd(),
    env: { ...process.env, MARKLY_E2E: '1' },
  });
});

test.afterEach(async () => {
  await app.close();
});

const hook = <R>(fn: (h: Hooks) => R) =>
  app.evaluate((_electron, src) => {
    const h = (globalThis as unknown as { __markly: Hooks }).__markly;
    if (!h) return null; // app still starting
    return new Function('h', `return (${src})(h)`)(h);
  }, fn.toString()) as Promise<R>;

async function windowByTitle(title: string) {
  await expect
    .poll(async () => (await Promise.all(app.windows().map((w) => w.title()))).includes(title))
    .toBe(true);
  for (const w of app.windows()) if ((await w.title()) === title) return w;
  throw new Error(`no window titled ${title}`);
}

test('launches with an overlay per display and a toolbar', async () => {
  await expect.poll(() => hook((h) => h.overlayCount())).toBeGreaterThan(0);
  await windowByTitle('Markly Toolbar');
  await expect.poll(() => hook((h) => h.toolbarVisible())).toBe(true);
  expect(await hook((h) => h.getMode())).toBe('click-through');
});

test('draw mode: a stroke is recorded, undone and redone', async () => {
  const overlay = await windowByTitle('Markly Overlay');
  const toolbar = await windowByTitle('Markly Toolbar');
  const count = () =>
    overlay.evaluate(() =>
      (
        globalThis as unknown as { __marklyOverlay: { elementCount(): number } }
      ).__marklyOverlay.elementCount(),
    );

  await toolbar.getByRole('button', { name: 'Draw mode' }).click();
  await expect.poll(() => hook((h) => h.getMode())).toBe('draw');
  await expect(overlay.locator('body')).toHaveClass(/drawing/);

  await overlay.mouse.move(100, 100);
  await overlay.mouse.down();
  for (let i = 1; i <= 10; i++) await overlay.mouse.move(100 + i * 15, 100 + i * 8);
  await overlay.mouse.up();
  await expect.poll(count).toBe(1);

  await expect(toolbar.getByRole('button', { name: 'Undo' })).toBeEnabled();
  await toolbar.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(count).toBe(0);
  await toolbar.getByRole('button', { name: 'Redo' }).click();
  await expect.poll(count).toBe(1);

  // Click-through keeps the drawing on screen.
  await toolbar.getByRole('button', { name: 'Click-through mode' }).click();
  await expect.poll(() => hook((h) => h.getMode())).toBe('click-through');
  await expect(overlay.locator('body')).not.toHaveClass(/drawing/);
  expect(await count()).toBe(1);

  await toolbar.getByRole('button', { name: 'Clear all' }).click();
  await expect.poll(count).toBe(0);
});
