import { defineConfig } from '@playwright/test';

// Generates the Microsoft Store screenshots: `pnpm store:screenshots` (needs a 1920x1080 display;
// on Linux run under `xvfb-run -s "-screen 0 1920x1080x24"`).
export default defineConfig({ testDir: '.', testMatch: 'capture.spec.ts', timeout: 120_000 });
