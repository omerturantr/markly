import { _electron as electron, expect, test } from '@playwright/test';

test('app launches and the preload bridge works', async () => {
  const app = await electron.launch({ args: ['.'], cwd: process.cwd() });
  const window = await app.firstWindow();
  await expect(window).toHaveTitle('Markly');
  await expect(window.getByTestId('app-info')).toContainText('v0.1.0');
  await app.close();
});
