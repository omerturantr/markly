import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dashboard, desktop, lessonSlide } from './scenes';

const OUT = join(import.meta.dirname, 'screenshots');
let app: ElectronApplication;

type Hooks = Record<string, (...a: unknown[]) => unknown>;
const hook = (src: string) =>
  app.evaluate((_e, code) => {
    const h = (globalThis as unknown as { __markly?: Hooks }).__markly;
    if (!h) return null; // still starting
    return new Function('h', `return (${code})(h)`)(h);
  }, src);

async function win(title: string): Promise<Page> {
  await expect
    .poll(async () => (await Promise.all(app.windows().map((w) => w.title()))).includes(title))
    .toBe(true);
  for (const w of app.windows()) if ((await w.title()) === title) return w;
  throw new Error(title);
}

/** Renders background HTML in an offscreen Electron window and returns PNG bytes (base64). */
const renderBackground = (html: string) =>
  app.evaluate(async ({ BrowserWindow }, markup) => {
    const w = new BrowserWindow({
      width: 1920,
      height: 1080,
      show: false,
      frame: false,
      webPreferences: { offscreen: true },
    });
    await w.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(markup)}`);
    await new Promise((r) => setTimeout(r, 300));
    const png = (await w.webContents.capturePage()).toPNG().toString('base64');
    w.destroy();
    return png;
  }, html);

const toolbarBounds = () =>
  app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find(
      (x) => x.webContents.getTitle() === 'Markly Toolbar',
    );
    return w ? w.getBounds() : null;
  });

/** Saves background + overlay (+ toolbar) layers; compose.py merges them. */
async function capture(name: string, background: string, overlay: Page, toolbar: Page | null) {
  writeFileSync(
    join(OUT, `.${name}-bg.png`),
    Buffer.from(await renderBackground(background), 'base64'),
  );
  // The colored draw-mode frame is a live hint, not part of the picture.
  await overlay.evaluate(() => {
    const frame = (
      globalThis as unknown as {
        document: { getElementById(id: string): { style: { display: string } } | null };
      }
    ).document.getElementById('frame');
    if (frame) frame.style.display = 'none';
  });
  await overlay.screenshot({ path: join(OUT, `.${name}-overlay.png`), omitBackground: true });
  if (toolbar) {
    await toolbar.screenshot({ path: join(OUT, `.${name}-toolbar.png`), omitBackground: true });
    writeFileSync(join(OUT, `.${name}-toolbar.json`), JSON.stringify(await toolbarBounds()));
  }
}

async function stroke(p: Page, pts: [number, number][]) {
  await p.mouse.move(...pts[0]!);
  await p.mouse.down();
  for (const pt of pts.slice(1)) await p.mouse.move(...pt);
  await p.mouse.up();
}
const line = (a: [number, number], b: [number, number], n = 16): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => [
    a[0] + ((b[0] - a[0]) * i) / n,
    a[1] + ((b[1] - a[1]) * i) / n,
  ]);
const wave = (x: number, y: number, w: number, amp: number, n = 40): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => [x + (w * i) / n, y + Math.sin(i / 2.2) * amp]);
const ring = (cx: number, cy: number, rx: number, ry: number, n = 48): [number, number][] =>
  Array.from({ length: n + 4 }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - 0.5;
    return [cx + Math.cos(a) * rx * (1 + 0.04 * Math.sin(i)), cy + Math.sin(a) * ry];
  });

test.beforeEach(async () => {
  app = await electron.launch({
    args: ['.'],
    cwd: join(import.meta.dirname, '..'),
    env: {
      ...process.env,
      MARKLY_E2E: '1',
      MARKLY_USER_DATA: mkdtempSync(join(tmpdir(), 'markly-shots-')),
    },
  });
  await expect.poll(() => hook('(h) => h.overlayCount()')).toBeGreaterThan(0);
});
test.afterEach(async () => app.close());

test('1 lesson', async () => {
  const overlay = await win('Markly Overlay');
  const toolbar = await win('Markly Toolbar');
  await hook('(h) => h.setAutoCollapse(false)');
  const key = (k: string) => overlay.keyboard.press(k);
  await hook("(h) => h.runAction('highlighter')");
  await key('3');
  await stroke(overlay, line([140, 160], [740, 160], 24));
  await key('p');
  await key('1');
  await toolbar.getByRole('radio', { name: 'Width 8' }).click();
  await stroke(overlay, wave(150, 268, 300, 4));
  await key('a');
  await stroke(overlay, line([570, 450], [790, 400]));
  await stroke(overlay, line([1140, 400], [1360, 455]));
  await stroke(overlay, line([1450, 590], [1140, 700]));
  await stroke(overlay, line([790, 720], [470, 590]));
  await key('n');
  for (const [x, y] of [
    [245, 435],
    [815, 345],
    [1385, 435],
    [815, 655],
  ] as [number, number][])
    await overlay.mouse.click(x, y);
  await key('5');
  await key('o');
  await stroke(overlay, line([1520, 70], [1790, 300]));
  await key('t');
  await overlay.mouse.click(1360, 300);
  await overlay.keyboard.type('Energy source!');
  await overlay.keyboard.press('Enter');
  await key('Escape');
  await toolbar.waitForTimeout(400);
  await capture('1-lesson', lessonSlide, overlay, toolbar);
});

test('2 meeting', async () => {
  const overlay = await win('Markly Overlay');
  const toolbar = await win('Markly Toolbar');
  const key = (k: string) => overlay.keyboard.press(k);
  const drawing = () => expect(overlay.locator('body')).toHaveClass(/drawing/);
  await hook('(h) => h.setAutoCollapse(false)');
  // Big green label first (width 14 = larger font), picked from the toolbar.
  await toolbar.getByRole('radio', { name: 'Color 4' }).click();
  await toolbar.getByRole('radio', { name: 'Width 14' }).click();
  await hook("(h) => h.runAction('text')");
  await drawing();
  await overlay.mouse.click(400, 300);
  await overlay.keyboard.type('+38% after the launch');
  await overlay.keyboard.press('Enter');
  await toolbar.getByRole('radio', { name: 'Width 4', exact: true }).click();
  await hook("(h) => h.runAction('ellipse')");
  await drawing();
  await stroke(overlay, line([1180, 330], [1790, 600]));
  await key('a');
  await stroke(overlay, line([900, 330], [1150, 430]));
  await key('3');
  await hook("(h) => h.runAction('pen')");
  await drawing();
  await stroke(overlay, wave(1575, 282, 190, 4));
  await toolbar.getByRole('button', { name: 'Collapse toolbar' }).click(); // show the small button
  await overlay.waitForTimeout(500);
  await capture('2-meeting', dashboard, overlay, toolbar);
});

test('3 whiteboard', async () => {
  const overlay = await win('Markly Overlay');
  const toolbar = await win('Markly Toolbar');
  await hook('(h) => h.setAutoCollapse(false)');
  await toolbar.getByRole('button', { name: 'Rotate toolbar' }).click();
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getTitle() === 'Markly Toolbar')
      ?.setPosition(60, 240);
  });
  await hook("(h) => h.runAction('whiteboard')");
  await hook("(h) => h.runAction('rectangle')");
  const key = (k: string) => overlay.keyboard.press(k);
  await key('8');
  const boxes: [number, number][] = [
    [360, 420],
    [860, 420],
    [1360, 420],
  ];
  for (const [x, y] of boxes) await stroke(overlay, line([x, y], [x + 300, y + 170]));
  await key('a');
  await key('5');
  await stroke(overlay, line([675, 505], [845, 505]));
  await stroke(overlay, line([1175, 505], [1345, 505]));
  await key('t');
  await key('8');
  for (const [[x, y], label] of [
    [[482, 505], 'Idea'],
    [[945, 505], 'Prototype'],
    [[1458, 505], 'Launch'],
  ] as [[number, number], string][]) {
    await overlay.mouse.click(x, y);
    await overlay.keyboard.type(label);
    await overlay.keyboard.press('Enter');
  }
  await key('p');
  await key('1');
  await stroke(overlay, ring(1510, 505, 230, 140));
  await key('t');
  await key('1');
  await overlay.mouse.click(1380, 720);
  await overlay.keyboard.type('Ship by Friday');
  await overlay.keyboard.press('Enter');
  await key('Escape');
  await toolbar.waitForTimeout(500);
  await capture(
    '3-whiteboard',
    '<html><body style="margin:0;background:#fdfdfb"></body></html>',
    overlay,
    toolbar,
  );
});

test('4 settings', async () => {
  const toolbar = await win('Markly Toolbar');
  await toolbar.getByRole('button', { name: 'Settings' }).click();
  const settings = await win('Markly Settings');
  await settings.setViewportSize({ width: 760, height: 900 });
  await settings.getByTestId('app-info').evaluate((el) => {
    (el as unknown as { textContent: string }).textContent = 'v0.2.0';
  });
  await settings.waitForTimeout(400);
  writeFileSync(
    join(OUT, '.4-settings-bg.png'),
    Buffer.from(await renderBackground(desktop), 'base64'),
  );
  await settings.screenshot({ path: join(OUT, '.4-settings-window.png') });
});
