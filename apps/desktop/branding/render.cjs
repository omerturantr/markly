// Rasterises SVGs with Chromium (smooth blurs) via Electron offscreen rendering.
// Usage: JOBS=jobs.json electron render.cjs   (jobs: [{svg, out, w, h}])
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 64,
    height: 64,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    useContentSize: true,
    enableLargerThanScreen: true,
    webPreferences: { offscreen: true },
  });
  try {
    const jobs = JSON.parse(fs.readFileSync(process.env.JOBS, 'utf8'));
    for (const [i, j] of jobs.entries()) {
      win.setContentSize(j.w, j.h);
      const svg = fs
        .readFileSync(j.svg, 'utf8')
        .replace(
          '<svg ',
          `<svg width="${j.w}" height="${j.h}" preserveAspectRatio="xMidYMid meet" `,
        );
      const file = path.join(os.tmpdir(), `markly-render-${process.pid}-${i}.html`);
      fs.writeFileSync(
        file,
        `<html><body style="margin:0;overflow:hidden;background:transparent">${svg}</body></html>`,
      );
      await win.loadFile(file);
      await new Promise((r) => setTimeout(r, 300));
      const img = await win.webContents.capturePage({ x: 0, y: 0, width: j.w, height: j.h });
      fs.writeFileSync(j.out, img.toPNG());
      fs.unlinkSync(file);
    }
  } catch (e) {
    console.error(e);
    app.exit(1);
    return;
  }
  app.quit();
});
